-- Facturas section removed: every visible document is a proforma.
-- Direct facturas (not generated from a proforma) become proformas and keep their NCF.
-- Facturas generated from a paid proforma stay as hidden copies (source_proforma_id set).
-- The stock trigger skips them: paid rows return early (old.status = 'paid') and
-- unpaid rows return early (new.status <> 'paid'), so no inventory movement is created.
update public.invoices
set factura_tipo = 'proforma',
	document_type = 'proforma'
where factura_tipo <> 'proforma'
	and source_proforma_id is null
	and document_type <> 'interna';
