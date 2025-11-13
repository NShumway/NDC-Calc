/**
 * NEWRX XML Generator
 * Generates realistic NEWRX (NCPDP SCRIPT) XML messages for demo data
 */

export interface NewRxPrescription {
	messageId: string;
	sentTime: Date;

	// Patient info
	patient: {
		firstName: string;
		lastName: string;
		dateOfBirth: string; // CCYYMMDD format
		gender: 'M' | 'F';
		address: {
			line1: string;
			city: string;
			state: string;
			zip: string;
		};
	};

	// Prescriber info
	prescriber: {
		npi: string;
		firstName: string;
		lastName: string;
		address: {
			line1: string;
			city: string;
			state: string;
			zip: string;
		};
		phone: string;
	};

	// Pharmacy info (optional)
	pharmacy?: {
		ncpdpId: string;
		name: string;
		address: {
			line1: string;
			city: string;
			state: string;
			zip: string;
		};
		phone: string;
	};

	// Medication
	medication: {
		drugDescription: string;
		drugCodedNdc?: string;
		quantity: number;
		quantityUnit: string;
		daysSupply: number;
		refills?: number; // Optional to test missing refills validation
		sig: string;
		substitutionsAllowed: boolean;
	};

	// Prescription metadata
	writtenDate?: string; // CCYYMMDD format - Optional to test missing date validation
	prescriptionReferenceNumber: string;
}

/**
 * Generate NEWRX XML from prescription data
 */
export function generateNewRxXML(prescription: NewRxPrescription): string {
	const {
		messageId,
		sentTime,
		patient,
		prescriber,
		pharmacy,
		medication,
		writtenDate,
		prescriptionReferenceNumber,
	} = prescription;

	// Format sent time to ISO 8601
	const sentTimeStr = sentTime.toISOString();

	// Build XML
	let xml = `<?xml version="1.0" encoding="UTF-8"?>
<Message xmlns="http://www.ncpdp.org/schema/SCRIPT" version="10.6">
  <Header>
    <To Qualifier="D">pharmacy@example.com</To>
    <From Qualifier="D">prescriber@example.com</From>
    <MessageID>${escapeXml(messageId)}</MessageID>
    <SentTime>${sentTimeStr}</SentTime>
  </Header>
  <Body>
    <NewRx>`;

	// Prescriber segment (PVDPC - required)
	xml += `
      <Prescriber>
        <Identification>
          <NPI>${escapeXml(prescriber.npi)}</NPI>
        </Identification>
        <Name>
          <LastName>${escapeXml(prescriber.lastName)}</LastName>
          <FirstName>${escapeXml(prescriber.firstName)}</FirstName>
        </Name>
        <Address>
          <AddressLine1>${escapeXml(prescriber.address.line1)}</AddressLine1>
          <City>${escapeXml(prescriber.address.city)}</City>
          <State>${escapeXml(prescriber.address.state)}</State>
          <ZipCode>${escapeXml(prescriber.address.zip)}</ZipCode>
        </Address>
        <CommunicationNumbers>
          <PrimaryTelephone>
            <Number>${escapeXml(prescriber.phone)}</Number>
          </PrimaryTelephone>
        </CommunicationNumbers>
      </Prescriber>`;

	// Pharmacy segment (PVDP2 - optional)
	if (pharmacy) {
		xml += `
      <Pharmacy>
        <Identification>
          <NCPDPID>${escapeXml(pharmacy.ncpdpId)}</NCPDPID>
        </Identification>
        <BusinessName>${escapeXml(pharmacy.name)}</BusinessName>
        <Address>
          <AddressLine1>${escapeXml(pharmacy.address.line1)}</AddressLine1>
          <City>${escapeXml(pharmacy.address.city)}</City>
          <State>${escapeXml(pharmacy.address.state)}</State>
          <ZipCode>${escapeXml(pharmacy.address.zip)}</ZipCode>
        </Address>
        <CommunicationNumbers>
          <PrimaryTelephone>
            <Number>${escapeXml(pharmacy.phone)}</Number>
          </PrimaryTelephone>
        </CommunicationNumbers>
      </Pharmacy>`;
	}

	// Patient segment (PTT - required)
	xml += `
      <Patient>
        <Name>
          <LastName>${escapeXml(patient.lastName)}</LastName>
          <FirstName>${escapeXml(patient.firstName)}</FirstName>
        </Name>
        <DateOfBirth>
          <Date>${patient.dateOfBirth}</Date>
        </DateOfBirth>
        <Gender>${patient.gender}</Gender>
        <Address>
          <AddressLine1>${escapeXml(patient.address.line1)}</AddressLine1>
          <City>${escapeXml(patient.address.city)}</City>
          <State>${escapeXml(patient.address.state)}</State>
          <ZipCode>${escapeXml(patient.address.zip)}</ZipCode>
        </Address>
      </Patient>`;

	// Medication Prescribed segment
	xml += `
      <MedicationPrescribed>
        <DrugDescription>${escapeXml(medication.drugDescription)}</DrugDescription>`;

	// Drug coded product (NDC - optional but common)
	if (medication.drugCodedNdc) {
		xml += `
        <DrugCoded>
          <ProductCode>
            <Code>${escapeXml(medication.drugCodedNdc)}</Code>
            <Qualifier>03</Qualifier>
          </ProductCode>
        </DrugCoded>`;
	}

	xml += `
        <Quantity>
          <Value>${medication.quantity}</Value>
          <CodeListQualifier>38</CodeListQualifier>
          <UnitSourceCode>${escapeXml(medication.quantityUnit)}</UnitSourceCode>
        </Quantity>
        <DaysSupply>${medication.daysSupply}</DaysSupply>
        <Substitutions>${medication.substitutionsAllowed ? '0' : '1'}</Substitutions>`;

	// WrittenDate is required per NCPDP SCRIPT standard, but we allow it to be missing for validation testing
	if (writtenDate) {
		xml += `
        <WrittenDate>
          <Date>${writtenDate}</Date>
        </WrittenDate>`;
	}

	// Refills is required per NCPDP SCRIPT standard, but we allow it to be missing for validation testing
	if (medication.refills !== undefined) {
		xml += `
        <Refills>
          <Quantity>${medication.refills}</Quantity>
        </Refills>`;
	}

	xml += `
        <Sig>
          <SigText>${escapeXml(medication.sig)}</SigText>
        </Sig>
      </MedicationPrescribed>`;

	// Prescription reference number
	xml += `
      <PrescriberOrderNumber>${escapeXml(prescriptionReferenceNumber)}</PrescriberOrderNumber>`;

	xml += `
    </NewRx>
  </Body>
</Message>`;

	return xml;
}

/**
 * Parse NEWRX XML to extract prescription data
 */
export function parseNewRxXML(xml: string): Partial<NewRxPrescription> {
	// Simple regex-based parsing (in production, use a proper XML parser)
	const extract = (tag: string): string | null => {
		const regex = new RegExp(`<${tag}>([^<]*)<\/${tag}>`, 'i');
		const match = xml.match(regex);
		return match ? match[1].trim() : null;
	};

	const extractNested = (parentTag: string, childTag: string): string | null => {
		const parentRegex = new RegExp(`<${parentTag}>(.*?)<\/${parentTag}>`, 'is');
		const parentMatch = xml.match(parentRegex);
		if (!parentMatch) return null;

		const childRegex = new RegExp(`<${childTag}>([^<]*)<\/${childTag}>`, 'i');
		const childMatch = parentMatch[1].match(childRegex);
		return childMatch ? childMatch[1].trim() : null;
	};

	return {
		messageId: extract('MessageID') || undefined,
		medication: {
			drugDescription: extract('DrugDescription') || '',
			drugCodedNdc: extractNested('ProductCode', 'Code') || undefined,
			quantity: parseFloat(extractNested('Quantity', 'Value') || '0'),
			quantityUnit: extractNested('Quantity', 'UnitSourceCode') || 'EA',
			daysSupply: parseInt(extract('DaysSupply') || '0'),
			refills: parseInt(extractNested('Refills', 'Quantity') || '0'),
			sig: extract('SigText') || '',
			substitutionsAllowed: extract('Substitutions') === '0',
		},
		writtenDate: extractNested('WrittenDate', 'Date') || undefined,
		prescriptionReferenceNumber: extract('PrescriberOrderNumber') || undefined,
	};
}

/**
 * Escape XML special characters
 */
function escapeXml(str: string): string {
	return str
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

/**
 * Generate demo patient data
 */
export function generateDemoPatient(): NewRxPrescription['patient'] {
	const patients = [
		{
			firstName: 'John',
			lastName: 'Smith',
			dateOfBirth: '19650315',
			gender: 'M' as const,
			address: {
				line1: '123 Main St',
				city: 'Springfield',
				state: 'IL',
				zip: '62701',
			},
		},
		{
			firstName: 'Mary',
			lastName: 'Johnson',
			dateOfBirth: '19780622',
			gender: 'F' as const,
			address: {
				line1: '456 Oak Ave',
				city: 'Portland',
				state: 'OR',
				zip: '97201',
			},
		},
		{
			firstName: 'Robert',
			lastName: 'Williams',
			dateOfBirth: '19520910',
			gender: 'M' as const,
			address: {
				line1: '789 Elm Street',
				city: 'Austin',
				state: 'TX',
				zip: '73301',
			},
		},
	];

	return patients[Math.floor(Math.random() * patients.length)];
}

/**
 * Generate demo prescriber data
 */
export function generateDemoPrescriber(): NewRxPrescription['prescriber'] {
	const prescribers = [
		{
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
		{
			npi: '2345678901',
			firstName: 'Michael',
			lastName: 'Chen',
			address: {
				line1: '200 Healthcare Blvd',
				city: 'Portland',
				state: 'OR',
				zip: '97201',
			},
			phone: '503-555-2345',
		},
	];

	return prescribers[Math.floor(Math.random() * prescribers.length)];
}

/**
 * Generate demo pharmacy data
 */
export function generateDemoPharmacy(): NewRxPrescription['pharmacy'] {
	return {
		ncpdpId: '1234567',
		name: 'Community Pharmacy',
		address: {
			line1: '500 Pharmacy Way',
			city: 'Springfield',
			state: 'IL',
			zip: '62701',
		},
		phone: '217-555-5000',
	};
}
