import { redirect } from '@sveltejs/kit';
import { getSessionUser } from '$lib/server/auth/session';
import { query } from '$lib/server/db/database';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	const sessionToken = cookies.get('session');

	if (!sessionToken) {
		throw redirect(303, '/login');
	}

	const user = await getSessionUser(sessionToken);

	if (!user) {
		cookies.delete('session', { path: '/' });
		throw redirect(303, '/login');
	}

	// Get all prescriptions needing review or auto-approved
	const result = await query(
		`SELECT id, drug_description, quantity, quantity_unit, sig_text, days_supply,
		        drug_coded_ndc, validated_ndc, match_type, severity,
		        comparison_notes, status, created_at,
		        validated_product, prescription_reference_number,
		        refills_authorized, written_date, substitutions_allowed
		 FROM prescriptions
		 WHERE user_id = $1 AND status IN ('pending', 'needs_review', 'auto_approved')
		 ORDER BY created_at DESC`,
		[user.id]
	);

	const prescriptions = result.rows.map((row) => {
		// Transform FDA product data from snake_case to camelCase for UI
		let providedDetails = null;
		if (row.validated_product) {
			const fdaProduct = row.validated_product;
			providedDetails = {
				ndc: fdaProduct.product_ndc || fdaProduct.ndc,
				genericName: fdaProduct.generic_name,
				brandName: fdaProduct.brand_name || null,
				dosageForm: fdaProduct.dosage_form,
				labelerName: fdaProduct.labeler_name,
				activeIngredients: fdaProduct.active_ingredients || [],
				productType: fdaProduct.product_type,
				deaSchedule: fdaProduct.dea_schedule || null,
			};
		}

		return {
			...row,
			// Map new schema fields to old UI field names for compatibility
			written_description: row.drug_description,
			sig: row.sig_text,
			provided_ndc: row.drug_coded_ndc,
			calculated_ndc: row.validated_ndc,
			provided_details: providedDetails,
			comparison_notes: row.comparison_notes || [],
		};
	});

	return {
		user,
		prescriptions,
	};
};
