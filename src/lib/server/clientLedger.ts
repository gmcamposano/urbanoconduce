import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/database.types';
import { buildClientLedger } from '$lib/clientLedger';

export async function loadClientLedger(
	supabase: SupabaseClient<Database>,
	clientId: string,
	range: { from?: string | null; to?: string | null } = {}
) {
	const [documents, payments] = await Promise.all([
		supabase
			.from('invoices')
			.select(
				'id, invoice_number, invoice_date, due_date, total_amount, status, factura_tipo, source_proforma_id, created_at'
			)
			.eq('client_id', clientId)
			.eq('factura_tipo', 'proforma'),
		supabase
			.from('accounting')
			.select('id, payment_date, amount, payment_method, reference_number, notes, created_at')
			.eq('client_id', clientId)
	]);
	if (documents.error) throw new Error(documents.error.message);
	if (payments.error) throw new Error(payments.error.message);
	return buildClientLedger(documents.data || [], payments.data || [], range);
}
