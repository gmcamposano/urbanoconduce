import assert from 'node:assert/strict';
import test from 'node:test';
import { buildClientLedger, type LedgerDocument, type LedgerPayment } from './clientLedger.ts';

const doc = (
	o: Partial<LedgerDocument> & { id: string; invoice_date: string; total_amount: number }
) =>
	({
		invoice_number: o.id,
		status: 'pending',
		factura_tipo: 'proforma',
		source_proforma_id: null,
		created_at: '',
		...o
	}) as LedgerDocument;

const pay = (id: string, payment_date: string, amount: number): LedgerPayment => ({
	id,
	payment_date,
	amount,
	payment_method: 'cash',
	created_at: ''
});

test('running balance: charges minus payments, by date', () => {
	const ledger = buildClientLedger(
		[doc({ id: 'P1', invoice_date: '2026-11-03', total_amount: 48232.5 })],
		[
			pay('a', '2026-11-12', 2195.4),
			pay('b', '2026-11-19', 15000),
			pay('c', '2026-11-26', 15000),
			pay('d', '2026-12-03', 15000)
		]
	);
	assert.deepEqual(
		ledger.entries.map((e) => e.balance),
		[48232.5, 46037.1, 31037.1, 16037.1, 1037.1]
	);
	assert.equal(ledger.balance, 1037.1);
	assert.equal(ledger.totalCharges, 48232.5);
	assert.equal(ledger.totalPayments, 47195.4);
});

test('overpayment shows a negative (a favor) balance', () => {
	const ledger = buildClientLedger(
		[doc({ id: 'P1', invoice_date: '2026-01-01', total_amount: 100 })],
		[pay('a', '2026-01-02', 150)]
	);
	assert.equal(ledger.balance, -50);
});

test('skips drafts and hidden converted copies', () => {
	const ledger = buildClientLedger(
		[
			doc({ id: 'P1', invoice_date: '2026-01-01', total_amount: 100, status: 'paid' }),
			doc({
				id: 'F1',
				invoice_date: '2026-02-01',
				total_amount: 100,
				factura_tipo: 'ninguna',
				status: 'paid',
				source_proforma_id: 'P1'
			}),
			doc({ id: 'F2', invoice_date: '2026-02-02', total_amount: 30, factura_tipo: 'ninguna' }),
			doc({ id: 'D1', invoice_date: '2026-02-03', total_amount: 999, status: 'draft' })
		],
		[pay('a', '2026-01-05', 100)]
	);
	assert.deepEqual(
		ledger.entries.map((e) => e.id),
		['P1', 'a', 'F2']
	);
	assert.equal(ledger.balance, 30);
});

test('same day: charge before payment', () => {
	const ledger = buildClientLedger(
		[doc({ id: 'P1', invoice_date: '2026-01-01', total_amount: 100 })],
		[pay('a', '2026-01-01', 40)]
	);
	assert.deepEqual(
		ledger.entries.map((e) => e.kind),
		['cargo', 'pago']
	);
});

test('date range keeps the opening balance', () => {
	const ledger = buildClientLedger(
		[doc({ id: 'P1', invoice_date: '2026-01-01', total_amount: 100 })],
		[pay('a', '2026-01-10', 30), pay('b', '2026-02-10', 20), pay('c', '2026-03-10', 10)],
		{ from: '2026-02-01', to: '2026-02-28' }
	);
	assert.equal(ledger.openingBalance, 70);
	assert.deepEqual(
		ledger.entries.map((e) => e.id),
		['b']
	);
	assert.equal(ledger.balance, 50);
	assert.equal(ledger.totalPayments, 20);
});
