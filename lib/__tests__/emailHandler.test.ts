import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../db/dailyTransactions", () => ({
  createDailyTransaction: vi.fn(async () => "daily-doc-1"),
  dailyTransactionExistsForMessage: vi.fn(async () => false),
}));

vi.mock("../db/savingsTransactions", () => ({
  createSavingsTransaction: vi.fn(async () => "savings-doc-1"),
  savingsTransactionExistsForMessage: vi.fn(async () => false),
}));

vi.mock("../db/emailFailures", () => ({
  alreadyNotifiedFailure: vi.fn(async () => false),
  recordFailureNotified: vi.fn(async () => {}),
}));

import { handleIncomingEmail } from "../emailHandler";
import {
  createDailyTransaction,
  dailyTransactionExistsForMessage,
} from "../db/dailyTransactions";
import {
  createSavingsTransaction,
  savingsTransactionExistsForMessage,
} from "../db/savingsTransactions";
import { alreadyNotifiedFailure, recordFailureNotified } from "../db/emailFailures";

const BCA_BODY = `
Status : Berhasil
Tanggal Transaksi : 13 Jul 2026 17:15:33
Jenis Transaksi : Pembayaran QRIS
Pembayaran Ke : FMI PLAZA OLEOS
Total Bayar : IDR 5,200.00
Nomor Referensi : 9527120260713171530273QRS0849819881
`;

const DANAMON_TRANSFER_BODY = `
Status Berhasil
No. Referensi 2026070719581198780
Nama Penerima Restiyana Dwi Astuti
Nominal Transaksi Rp50.000,00
`;

const DBS_SAVINGS_TRANSFER_BODY = `
Hai, RESTIYANA DWI ASTUTI,

Kamu telah berhasil melakukan transfer sebesar Rp 3000000 ke rekening yang berakhiran 6483 pada 25-Sep-2026.
`;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.DBS_SAVINGS_ACCOUNTS = "6483:Bayar Kosan";
});

afterEach(() => {
  delete process.env.DBS_SAVINGS_ACCOUNTS;
});

describe("handleIncomingEmail", () => {
  it("logs a real transaction and stores the Gmail messageId for dedupe", async () => {
    const outcome = await handleIncomingEmail({
      from: "BCA <bca@bca.co.id>",
      subject: "Internet Transaction Journal",
      body: BCA_BODY,
      messageId: "gmail-msg-1",
    });

    expect(outcome).toEqual({
      logged: true,
      category: "Food",
      amount: 5200,
      note: "FMI PLAZA OLEOS",
      pending: false,
    });
    expect(createDailyTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "expense",
        amount: 5200,
        category: "Food",
        pending: false,
        sourceMessageId: "gmail-msg-1",
      })
    );
  });

  it("skips a duplicate message without writing anything", async () => {
    vi.mocked(dailyTransactionExistsForMessage).mockResolvedValueOnce(true);

    const outcome = await handleIncomingEmail({
      from: "BCA <bca@bca.co.id>",
      subject: "Internet Transaction Journal",
      body: BCA_BODY,
      messageId: "gmail-msg-1",
    });

    expect(outcome).toEqual({
      logged: false,
      reason: "duplicate (already logged)",
      notify: false,
    });
    expect(createDailyTransaction).not.toHaveBeenCalled();
  });

  it("logs a DBS transfer to a mapped savings account as a Savings deposit, not an expense", async () => {
    const outcome = await handleIncomingEmail({
      from: "digibank <digibankid@dbs.com>",
      subject: "digibank - Konfirmasi transfer ke rekening DBS kamu",
      body: DBS_SAVINGS_TRANSFER_BODY,
      messageId: "gmail-msg-savings",
    });

    expect(outcome).toEqual({
      logged: true,
      category: "Bayar Kosan",
      amount: 3000000,
      note: "DBS transfer",
      pending: false,
      savings: true,
    });
    expect(createSavingsTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        direction: "in",
        amount: 3000000,
        goal: "Bayar Kosan",
        sourceMessageId: "gmail-msg-savings",
      })
    );
    expect(createDailyTransaction).not.toHaveBeenCalled();
  });

  it("skips a duplicate DBS savings deposit without writing anything", async () => {
    vi.mocked(savingsTransactionExistsForMessage).mockResolvedValueOnce(true);

    const outcome = await handleIncomingEmail({
      from: "digibank <digibankid@dbs.com>",
      subject: "digibank - Konfirmasi transfer ke rekening DBS kamu",
      body: DBS_SAVINGS_TRANSFER_BODY,
      messageId: "gmail-msg-savings",
    });

    expect(outcome).toEqual({
      logged: false,
      reason: "duplicate (already logged)",
      notify: false,
    });
    expect(createSavingsTransaction).not.toHaveBeenCalled();
  });

  it("still skips a DBS self-transfer to an unmapped account", async () => {
    const body = `
Hai, RESTIYANA DWI ASTUTI,

Kamu telah berhasil melakukan transfer sebesar Rp 1000000 ke rekening yang berakhiran 6653 pada 25-Sep-2026.
`;
    const outcome = await handleIncomingEmail({
      from: "digibank <digibankid@dbs.com>",
      subject: "digibank - Konfirmasi transfer ke rekening DBS kamu",
      body,
      messageId: "gmail-msg-4",
    });

    expect(outcome.logged).toBe(false);
    expect(createSavingsTransaction).not.toHaveBeenCalled();
    expect(createDailyTransaction).not.toHaveBeenCalled();
  });

  it("skips a Danamon self-transfer without writing anything", async () => {
    const outcome = await handleIncomingEmail({
      from: "D-Bank PRO by Danamon <dbank.app@danamon.co.id>",
      subject: "Transfer ke Rekening Lain Berhasil (Tidak Perlu Dibalas)",
      body: DANAMON_TRANSFER_BODY,
      messageId: "gmail-msg-2",
    });

    expect(outcome.logged).toBe(false);
    expect(outcome).toMatchObject({ notify: false });
    expect(createDailyTransaction).not.toHaveBeenCalled();
  });

  it("does not write anything for an unrecognized sender", async () => {
    const outcome = await handleIncomingEmail({
      from: "someone@example.com",
      subject: "hi",
      body: "not a bank email",
      messageId: "gmail-msg-3",
    });

    expect(outcome).toEqual({
      logged: false,
      reason: "unrecognized sender or unparseable email",
      notify: true,
    });
    expect(createDailyTransaction).not.toHaveBeenCalled();
    expect(recordFailureNotified).toHaveBeenCalledWith("gmail-msg-3");
  });

  it("treats concurrent ALREADY_EXISTS writes as a duplicate", async () => {
    vi.mocked(createDailyTransaction).mockRejectedValueOnce(
      Object.assign(new Error("ALREADY_EXISTS"), { code: 6 })
    );

    const outcome = await handleIncomingEmail({
      from: "BCA <bca@bca.co.id>",
      subject: "Internet Transaction Journal",
      body: BCA_BODY,
      messageId: "gmail-msg-race",
    });

    expect(outcome).toEqual({
      logged: false,
      reason: "duplicate (already logged)",
      notify: false,
    });
  });

  it("does not re-notify a retry of the same unparseable message", async () => {
    vi.mocked(alreadyNotifiedFailure).mockResolvedValueOnce(true);

    const outcome = await handleIncomingEmail({
      from: "someone@example.com",
      subject: "hi",
      body: "not a bank email",
      messageId: "gmail-msg-3",
    });

    expect(outcome).toEqual({
      logged: false,
      reason: "unrecognized sender or unparseable email",
      notify: false,
    });
    expect(recordFailureNotified).not.toHaveBeenCalled();
  });
});
