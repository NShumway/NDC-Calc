import { describe, it, expect } from 'vitest';
import { generateNewRxXML, parseNewRxXML, type NewRxPrescription } from './generator';

describe('NewRx XML Generator', () => {
	const samplePrescription: NewRxPrescription = {
		messageId: 'TEST-MSG-001',
		sentTime: new Date('2024-11-12T10:00:00Z'),
		patient: {
			firstName: 'John',
			lastName: 'Smith',
			dateOfBirth: '19650315',
			gender: 'M',
			address: {
				line1: '123 Main St',
				city: 'Springfield',
				state: 'IL',
				zip: '62701',
			},
		},
		prescriber: {
			npi: '1234567890',
			firstName: 'Sarah',
			lastName: 'Anderson',
			address: {
				line1: '100 Medical Plaza',
				city: 'Springfield',
				state: 'IL',
				zip: '62701',
			},
			phone: '217-555-1234',
		},
		pharmacy: {
			ncpdpId: '1234567',
			name: 'Community Pharmacy',
			address: {
				line1: '500 Pharmacy Way',
				city: 'Springfield',
				state: 'IL',
				zip: '62701',
			},
			phone: '217-555-5000',
		},
		medication: {
			drugDescription: 'Metformin Hydrochloride 500mg tablet',
			drugCodedNdc: '42291-824',
			quantity: 60,
			quantityUnit: 'EA',
			daysSupply: 30,
			refills: 3,
			sig: 'Take 1 tablet twice daily with meals',
			substitutionsAllowed: true,
		},
		writtenDate: '20241101',
		prescriptionReferenceNumber: 'RX123456',
	};

	describe('generateNewRxXML', () => {
		it('should generate valid XML with all required fields', () => {
			const xml = generateNewRxXML(samplePrescription);

			// Check XML declaration
			expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');

			// Check root element
			expect(xml).toContain('<Message xmlns="http://www.ncpdp.org/schema/SCRIPT"');

			// Check header
			expect(xml).toContain('<MessageID>TEST-MSG-001</MessageID>');
			expect(xml).toContain('<SentTime>2024-11-12T10:00:00.000Z</SentTime>');

			// Check prescriber
			expect(xml).toContain('<NPI>1234567890</NPI>');
			expect(xml).toContain('<LastName>Anderson</LastName>');
			expect(xml).toContain('<FirstName>Sarah</FirstName>');

			// Check patient
			expect(xml).toContain('<LastName>Smith</LastName>');
			expect(xml).toContain('<FirstName>John</FirstName>');
			expect(xml).toContain('<Date>19650315</Date>');
			expect(xml).toContain('<Gender>M</Gender>');

			// Check medication
			expect(xml).toContain(
				'<DrugDescription>Metformin Hydrochloride 500mg tablet</DrugDescription>'
			);
			expect(xml).toContain('<Code>42291-824</Code>');
			expect(xml).toContain('<Value>60</Value>');
			expect(xml).toContain('<DaysSupply>30</DaysSupply>');
			expect(xml).toContain('<Quantity>3</Quantity>'); // Refills
			expect(xml).toContain('<SigText>Take 1 tablet twice daily with meals</SigText>');

			// Check written date
			expect(xml).toContain('<WrittenDate>');
			expect(xml).toContain('<Date>20241101</Date>');

			// Check prescription reference
			expect(xml).toContain('<PrescriberOrderNumber>RX123456</PrescriberOrderNumber>');
		});

		it('should handle optional pharmacy field', () => {
			const prescriptionWithoutPharmacy: NewRxPrescription = {
				...samplePrescription,
				pharmacy: undefined,
			};

			const xml = generateNewRxXML(prescriptionWithoutPharmacy);

			expect(xml).not.toContain('<Pharmacy>');
			expect(xml).toContain('<Patient>'); // Should still have other sections
		});

		it('should handle optional drugCodedNdc field', () => {
			const prescriptionWithoutNDC: NewRxPrescription = {
				...samplePrescription,
				medication: {
					...samplePrescription.medication,
					drugCodedNdc: undefined,
				},
			};

			const xml = generateNewRxXML(prescriptionWithoutNDC);

			expect(xml).not.toContain('<DrugCoded>');
			expect(xml).toContain('<DrugDescription>'); // Should still have description
		});

		it('should handle missing written date (for validation testing)', () => {
			const prescriptionWithoutDate: NewRxPrescription = {
				...samplePrescription,
				writtenDate: undefined,
			};

			const xml = generateNewRxXML(prescriptionWithoutDate);

			expect(xml).not.toContain('<WrittenDate>');
			expect(xml).toContain('<Sig>'); // Should still have other fields
		});

		it('should handle missing refills (for validation testing)', () => {
			const prescriptionWithoutRefills: NewRxPrescription = {
				...samplePrescription,
				medication: {
					...samplePrescription.medication,
					refills: undefined,
				},
			};

			const xml = generateNewRxXML(prescriptionWithoutRefills);

			expect(xml).not.toContain('<Refills>');
			expect(xml).toContain('<Sig>'); // Should still have other fields
		});

		it('should handle refills = 0', () => {
			const prescriptionWithZeroRefills: NewRxPrescription = {
				...samplePrescription,
				medication: {
					...samplePrescription.medication,
					refills: 0,
				},
			};

			const xml = generateNewRxXML(prescriptionWithZeroRefills);

			expect(xml).toContain('<Refills>');
			expect(xml).toContain('<Quantity>0</Quantity>');
		});

		it('should properly escape XML special characters', () => {
			const prescriptionWithSpecialChars: NewRxPrescription = {
				...samplePrescription,
				medication: {
					...samplePrescription.medication,
					sig: 'Take 1 tablet with <meal> & "water"',
				},
			};

			const xml = generateNewRxXML(prescriptionWithSpecialChars);

			// Should escape special characters
			expect(xml).toContain('&lt;meal&gt;');
			expect(xml).toContain('&amp;');
			expect(xml).toContain('&quot;water&quot;');
		});
	});

	describe('parseNewRxXML', () => {
		it('should parse generated XML back to prescription data', () => {
			const xml = generateNewRxXML(samplePrescription);
			const parsed = parseNewRxXML(xml);

			expect(parsed.messageId).toBe('TEST-MSG-001');
			expect(parsed.medication?.drugDescription).toBe('Metformin Hydrochloride 500mg tablet');
			expect(parsed.medication?.drugCodedNdc).toBe('42291-824');
			expect(parsed.medication?.quantity).toBe(60);
			expect(parsed.medication?.daysSupply).toBe(30);
			expect(parsed.medication?.refills).toBe(3);
			expect(parsed.medication?.sig).toBe('Take 1 tablet twice daily with meals');
			expect(parsed.writtenDate).toBe('20241101');
			expect(parsed.prescriptionReferenceNumber).toBe('RX123456');
		});

		it('should handle XML without optional fields', () => {
			const prescriptionMinimal: NewRxPrescription = {
				...samplePrescription,
				medication: {
					...samplePrescription.medication,
					drugCodedNdc: undefined,
					refills: undefined,
				},
				writtenDate: undefined,
			};

			const xml = generateNewRxXML(prescriptionMinimal);
			const parsed = parseNewRxXML(xml);

			expect(parsed.medication?.drugCodedNdc).toBeUndefined();
			expect(parsed.medication?.refills).toBe(0); // Default parsing
			expect(parsed.writtenDate).toBeUndefined();
		});

		it('should handle malformed XML gracefully', () => {
			const malformedXml = '<Message><Invalid>data</Invalid></Message>';
			const parsed = parseNewRxXML(malformedXml);

			expect(parsed.messageId).toBeUndefined();
			expect(parsed.medication?.drugDescription).toBe('');
		});

		it('should parse refills = 0 correctly', () => {
			const prescriptionWithZeroRefills: NewRxPrescription = {
				...samplePrescription,
				medication: {
					...samplePrescription.medication,
					refills: 0,
				},
			};

			const xml = generateNewRxXML(prescriptionWithZeroRefills);
			const parsed = parseNewRxXML(xml);

			expect(parsed.medication?.refills).toBe(0);
		});
	});

	describe('Round-trip conversion', () => {
		it('should maintain data integrity through XML generation and parsing', () => {
			const xml = generateNewRxXML(samplePrescription);
			const parsed = parseNewRxXML(xml);

			// Check all critical fields
			expect(parsed.messageId).toBe(samplePrescription.messageId);
			expect(parsed.medication?.drugDescription).toBe(
				samplePrescription.medication.drugDescription
			);
			expect(parsed.medication?.drugCodedNdc).toBe(samplePrescription.medication.drugCodedNdc);
			expect(parsed.medication?.quantity).toBe(samplePrescription.medication.quantity);
			expect(parsed.medication?.daysSupply).toBe(samplePrescription.medication.daysSupply);
			expect(parsed.medication?.refills).toBe(samplePrescription.medication.refills);
			expect(parsed.medication?.sig).toBe(samplePrescription.medication.sig);
			expect(parsed.writtenDate).toBe(samplePrescription.writtenDate);
			expect(parsed.prescriptionReferenceNumber).toBe(
				samplePrescription.prescriptionReferenceNumber
			);
		});
	});
});
