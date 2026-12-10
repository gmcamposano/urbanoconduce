/** Histórico de un Cliente: cargos (proformas) y pagos por fecha, con balance acumulado. */

export type LedgerDocument = {
	id: string;
	invoice_number: string;
	invoice_date: string;
	due_date?: string | null;
	total_amount: number | string;
	status: string;
	factura_tipo: string;
	source_proforma_id?: string | null;
	created_at?: string | null;
};

export type LedgerPayment = {
	id: string;
	payment_date: string;
	amount: number | string;
	payment_method: string;
	reference_number?: string | null;
	notes?: string | null;
	created_at?: string | null;
};

export type LedgerEntry = {
	kind: 'cargo' | 'pago';
	id: string;
	date: string;
	/** Número del documento, o método del pago */
	label: string;
	/** Referencia o notas del pago; null en cargos */
	detail: string | null;
	charge: number;
	payment: number;
	/** Positivo = el cliente debe; negativo = saldo a favor */
	balance: number;
};

export type ClientLedger = {
	entries: LedgerEntry[];
	/** Balance antes del primer movimiento mostrado (0 sin filtro de fecha) */
	openingBalance: number;
	totalCharges: number;
	totalPayments: number;
	balance: number;
};

const METHOD_LABELS: Record<string, string> = {
	cash: 'Efectivo',
	transfer: 'Transferencia',
	check: 'Cheque',
	card: 'Tarjeta',
	other: 'Otro'
};

export function paymentMethodLabel(method: string) {
	return METHOD_LABELS[method] ?? method;
}

function amount(value: number | string | null | undefined) {
	const n = Number(value ?? 0);
	return Number.isFinite(n) ? n : 0;
}

function round2(n: number) {
	return Math.round(n * 100) / 100;
}

/**
 * Cargos: proformas que no son borrador. Las copias ocultas de proformas convertidas
 * (source_proforma_id) no cuentan: la proforma original ya está.
 * Mismo día: primero cargos, luego pagos; después por creación.
 */
export function buildClientLedger(
	documents: LedgerDocument[],
	payments: LedgerPayment[],
	range: { from?: string | null; to?: string | null } = {}
): ClientLedger {
	const rows: (Omit<LedgerEntry, 'balance'> & { createdAt: string })[] = [];

	for (const doc of documents) {
		if (doc.status === 'draft') continue;
		if (doc.source_proforma_id) continue;
		rows.push({
			kind: 'cargo',
			id: doc.id,
			date: doc.invoice_date,
			label: doc.invoice_number,
			detail: null,
			charge: amount(doc.total_amount),
			payment: 0,
			createdAt: doc.created_at ?? ''
		});
	}

	for (const p of payments) {
		rows.push({
			kind: 'pago',
			id: p.id,
			date: p.payment_date,
			label: paymentMethodLabel(p.payment_method),
			detail: p.reference_number || p.notes || null,
			charge: 0,
			payment: amount(p.amount),
			createdAt: p.created_at ?? ''
		});
	}

	rows.sort(
		(a, b) =>
			a.date.localeCompare(b.date) ||
			(a.kind === b.kind ? 0 : a.kind === 'cargo' ? -1 : 1) ||
			a.createdAt.localeCompare(b.createdAt)
	);

	let running = 0;
	let openingBalance = 0;
	let totalCharges = 0;
	let totalPayments = 0;
	const entries: LedgerEntry[] = [];

	for (const { createdAt: _createdAt, ...row } of rows) {
		void _createdAt;
		running = round2(running + row.charge - row.payment);
		if (range.from && row.date < range.from) {
			openingBalance = running;
			continue;
		}
		if (range.to && row.date > range.to) continue;
		totalCharges += row.charge;
		totalPayments += row.payment;
		entries.push({ ...row, balance: running });
	}

	const balance = entries.length ? entries[entries.length - 1].balance : openingBalance;
	return {
		entries,
		openingBalance,
		totalCharges: round2(totalCharges),
		totalPayments: round2(totalPayments),
		balance
	};
}
