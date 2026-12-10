import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getClientDisplay } from '$lib/server/accounting';
import { loadClientLedger } from '$lib/server/clientLedger';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { user } = await locals.safeGetUser();
	if (!user) throw redirect(303, '/login');
	if (locals.role !== 'admin' && locals.role !== 'editor') throw redirect(303, '/dashboard');

	const { data: rows, error } = await locals.supabase
		.from('clients')
		.select('id, client_type, full_name, alias, company_name, rnc');
	if (error) console.error('History load error (clients):', error.message);

	const clients = (rows || [])
		.map((c) => ({ id: c.id, name: getClientDisplay(c), rnc: c.rnc, alias: c.alias }))
		.sort((a, b) => a.name.localeCompare(b.name));

	const clientId = url.searchParams.get('client');
	const client = clients.find((c) => c.id === clientId) ?? null;
	if (!client) return { clients, client: null, ledger: null, ledgerError: null };

	try {
		const ledger = await loadClientLedger(locals.supabase, client.id);
		return { clients, client, ledger, ledgerError: null };
	} catch (e) {
		const message = e instanceof Error ? e.message : 'Error al cargar el histórico.';
		console.error('History load error (ledger):', message);
		return { clients, client, ledger: null, ledgerError: message };
	}
};
