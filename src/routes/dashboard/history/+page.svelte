<script lang="ts">
	import { resolve } from '$app/paths';
	import Card from '$lib/components/ui/Card.svelte';
	import CardContent from '$lib/components/ui/CardContent.svelte';
	import SearchableSelect from '$lib/components/ui/SearchableSelect.svelte';
	import { History, Printer, Loader2 } from '@lucide/svelte';

	let { data } = $props();

	let loading = $state(false);

	const clientOptions = $derived(
		data.clients.map((c) => ({
			value: c.id,
			label: c.alias && c.alias !== c.name ? `${c.name} (${c.alias})` : c.name
		}))
	);
	const ledger = $derived(data.ledger);
	const entries = $derived(ledger?.entries ?? []);
	const balance = $derived(ledger?.balance ?? 0);

	let clientForm: HTMLFormElement | null = $state(null);
	let selectedClient = $state('');

	$effect(() => {
		selectedClient = data.client?.id ?? '';
		loading = false;
	});

	function selectClient(id: string) {
		if (!id || id === data.client?.id) return;
		selectedClient = id;
		loading = true;
		// GET form: SvelteKit navigates client-side to ?client=id
		queueMicrotask(() => clientForm?.requestSubmit());
	}

	function formatCurrency(value: number) {
		return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
	}

	function formatDate(value: string) {
		return new Date(value + 'T00:00:00').toLocaleDateString('es-DO', {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	}

	function balanceLabel(value: number) {
		if (Math.abs(value) < 0.005) return 'Al día';
		return value > 0 ? 'Debe' : 'A favor';
	}

	function balanceClass(value: number) {
		if (Math.abs(value) < 0.005) return 'text-[#707070]';
		return value > 0 ? 'text-[#171717]' : 'text-[#24b47e]';
	}

	const today = new Date().toISOString().slice(0, 10);
</script>

<svelte:head>
	<title>Histórico{data.client ? ` - ${data.client.name}` : ''} - magikalInvoice</title>
</svelte:head>

<div class="flex flex-1 flex-col justify-start space-y-8 text-[#171717]">
	<div class="no-print border-b border-[#ededed] pb-5">
		<h1 class="text-2xl font-medium tracking-tight text-[#171717]">Histórico</h1>
		<p class="mt-0.5 text-xs text-[#707070]">
			Proformas y pagos de un cliente por fecha, con el balance después de cada movimiento.
		</p>
	</div>

	<div
		class="no-print flex flex-col items-stretch justify-between gap-4 rounded-lg border border-[#dfdfdf] bg-white p-4 md:flex-row md:items-end"
	>
		<form
			method="GET"
			action={resolve('/dashboard/history')}
			class="w-full md:max-w-md"
			bind:this={clientForm}
		>
			<input type="hidden" name="client" value={selectedClient} />
			<SearchableSelect
				label="Cliente"
				options={clientOptions}
				value={data.client?.id ?? ''}
				placeholder="Elige un cliente"
				fuzzy
				disabled={loading}
				onchange={selectClient}
			/>
		</form>
		<div class="flex items-center justify-end gap-3">
			{#if loading}
				<Loader2 class="h-4 w-4 animate-spin text-[#24b47e]" />
				<span class="text-xs text-[#707070]">Cargando...</span>
			{/if}
			{#if ledger}
				<button
					type="button"
					class="flex cursor-pointer items-center gap-2 rounded-md border border-[#dfdfdf] bg-white px-3 py-2 text-xs font-medium text-[#171717] transition-colors duration-200 hover:border-[#c7c7c7] hover:bg-[#fafafa]"
					onclick={() => window.print()}
				>
					<Printer class="h-3.5 w-3.5" />
					Imprimir
				</button>
			{/if}
		</div>
	</div>

	{#if !data.client}
		<div
			class="flex flex-col items-center gap-2 rounded-lg border border-dashed border-[#dfdfdf] bg-white px-6 py-16 text-center"
		>
			<History class="h-6 w-6 text-[#b2b2b2]" />
			<p class="text-sm text-[#707070]">Elige un cliente para ver su histórico.</p>
		</div>
	{:else if data.ledgerError}
		<p
			class="rounded-md border border-[#ff2201]/30 bg-[#ff2201]/5 px-4 py-3 text-sm text-[#171717]"
		>
			No se pudo cargar el histórico: {data.ledgerError}
		</p>
	{:else if ledger}
		<div class="hidden print:block">
			<h1 class="text-xl font-medium">Estado de cuenta</h1>
			<p class="mt-1 text-sm">
				{data.client.name}{data.client.rnc ? ` · RNC ${data.client.rnc}` : ''}
			</p>
			<p class="text-xs text-[#707070]">Al {formatDate(today)}</p>
		</div>

		<div class="grid grid-cols-1 gap-5 sm:grid-cols-3">
			<Card class="print-card bg-white">
				<CardContent class="p-5">
					<p class="text-xs text-[#707070]">Total cargado</p>
					<p class="mt-1 font-mono text-lg font-medium tabular-nums">
						{formatCurrency(ledger.totalCharges)}
					</p>
				</CardContent>
			</Card>
			<Card class="print-card bg-white">
				<CardContent class="p-5">
					<p class="text-xs text-[#707070]">Total pagado</p>
					<p class="mt-1 font-mono text-lg font-medium tabular-nums">
						{formatCurrency(ledger.totalPayments)}
					</p>
				</CardContent>
			</Card>
			<Card class="print-card bg-white">
				<CardContent class="p-5">
					<p class="text-xs text-[#707070]">Balance · {balanceLabel(balance)}</p>
					<p class="mt-1 font-mono text-lg font-medium tabular-nums {balanceClass(balance)}">
						{formatCurrency(Math.abs(balance))}
					</p>
				</CardContent>
			</Card>
		</div>

		<Card class="print-card bg-white">
			<CardContent class="p-0">
				<div class="overflow-x-auto">
					<table class="w-full text-left text-sm text-[#171717]">
						<thead class="text-xs tracking-wider text-[#707070] uppercase">
							<tr class="border-b border-[#ededed] bg-[#fafafa]">
								<th class="px-4 py-3 font-bold">Fecha</th>
								<th class="px-4 py-3 font-bold">Movimiento</th>
								<th class="px-4 py-3 text-right font-bold">Cargo</th>
								<th class="px-4 py-3 text-right font-bold">Pago</th>
								<th class="px-4 py-3 text-right font-bold">Balance</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-[#ededed]">
							{#if entries.length === 0}
								<tr>
									<td colspan="5" class="px-4 py-10 text-center text-xs text-[#707070]">
										Este cliente no tiene proformas ni pagos.
									</td>
								</tr>
							{:else}
								{#each entries as entry (entry.kind + entry.id)}
									<tr class="transition-colors duration-150 hover:bg-[#fafafa]">
										<td class="px-4 py-3 whitespace-nowrap text-[#707070]">
											{formatDate(entry.date)}
										</td>
										<td class="px-4 py-3">
											{#if entry.kind === 'cargo'}
												<a
													class="font-medium hover:text-[#24b47e]"
													href={resolve('/dashboard/proforma/[id]', { id: entry.id })}
												>
													Proforma {entry.label}
												</a>
											{:else}
												<span class="font-medium">Pago</span>
												<span class="text-[#707070]">
													· {entry.label}{entry.detail ? ` · ${entry.detail}` : ''}
												</span>
											{/if}
										</td>
										<td class="px-4 py-3 text-right font-mono tabular-nums">
											{entry.charge ? formatCurrency(entry.charge) : ''}
										</td>
										<td class="px-4 py-3 text-right font-mono text-[#24b47e] tabular-nums">
											{entry.payment ? `−${formatCurrency(entry.payment)}` : ''}
										</td>
										<td
											class="px-4 py-3 text-right font-mono font-medium whitespace-nowrap tabular-nums {balanceClass(
												entry.balance
											)}"
										>
											{formatCurrency(Math.abs(entry.balance))}
											{#if entry.balance < -0.005}
												<span class="text-[10px] font-normal">a favor</span>
											{/if}
										</td>
									</tr>
								{/each}
							{/if}
						</tbody>
					</table>
				</div>
			</CardContent>
		</Card>
	{/if}
</div>
