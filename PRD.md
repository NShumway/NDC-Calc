# NDC Validation & Quantity Calculator - Product Requirements Document

## Project Overview

**Organization:** Foundation Health
**Project:** NDC Validation & Quantity Calculator
**Version:** 2.0 (Revised based on pharmacy workflow research)

---

## Executive Summary

This solution addresses critical prescription fulfillment challenges in pharmacy operations by validating National Drug Codes (NDCs) from electronic prescriptions, identifying inactive or mismatched codes, and calculating accurate dispense quantities. The tool reduces claim rejections, minimizes workflow disruptions, and improves patient safety.

---

## Problem Statement

### Current Pain Points

Electronic prescriptions (e-prescriptions) following the NCPDP SCRIPT standard frequently contain NDC-related issues:

1. **Obsolete NDCs**: ~33% of e-prescriptions contain obsolete, repackaged, or inactive NDCs
2. **NDC-Description Mismatches**: 2+ per 1,000 prescriptions have NDCs that don't match the drug description
3. **Workflow Disruptions**: Pharmacists spend ~6 minutes per problematic prescription resolving NDC issues
4. **Claim Rejections**: Invalid or obsolete NDCs cause insurance claim denials, requiring resubmission
5. **Safety Risks**: Incorrect NDCs may bypass drug interaction alerts in pharmacy systems
6. **Format Errors**: NDCs submitted in incorrect formats (missing leading zeros, wrong segmentation) cause claim rejections

### Root Causes

- Prescribers don't know which specific NDC they're selecting in their EHR systems
- E-prescribing systems use "representative NDCs" that may be outdated
- NDC databases aren't consistently updated across systems
- No real-time validation occurs before prescriptions reach the pharmacy

### Business Impact

- Delayed prescription fulfillment
- Increased operational costs (manual verification time)
- Insurance claim rejection and reprocessing overhead
- Potential medication errors and patient safety risks
- Staff frustration and cognitive burden

---

## Success Metrics

### Primary KPIs

- **NDC Validation Accuracy**: 95%+ correct identification of active vs obsolete NDCs
- **Claim Rejection Reduction**: 50% reduction in NDC-related claim rejections
- **Time Savings**: Reduce average resolution time from 6 minutes to <2 minutes per problematic prescription
- **User Satisfaction**: 4.5/5 or higher in pilot testing

### Secondary Metrics

- Number of prescriptions validated per day
- Percentage of prescriptions flagged for review
- Most common NDC issues identified
- Prescriber offices with highest error rates (for quality improvement initiatives)

---

## Target Users

### Primary Users

**Pharmacy Technicians**

- **Need**: Quickly validate incoming e-prescription NDCs
- **Pain Point**: Manually checking if NDCs are active and match drug descriptions
- **Goal**: Identify problem prescriptions before they cause downstream issues

**Pharmacists**

- **Need**: Find correct alternative NDCs when e-prescription NDC is invalid
- **Pain Point**: Searching through databases to find active replacements
- **Goal**: Fill prescriptions accurately without delays or claim rejections

### Secondary Users

**Healthcare Administrators**

- **Need**: Monitor prescription quality and identify systemic issues
- **Pain Point**: No visibility into frequency and types of NDC problems
- **Goal**: Track metrics for quality improvement and prescriber education

---

## User Stories

### Pharmacy Technician Stories

**US-1**: As a pharmacy technician, I want to **validate an NDC from an incoming e-prescription** against the drug description, so that I can **identify mismatches before processing**.

**US-2**: As a pharmacy technician, I want to **see at a glance which prescriptions in today's queue have NDC issues**, so that I can **prioritize which need pharmacist review**.

**US-3**: As a pharmacy technician, I want the system to **flag inactive or obsolete NDCs**, so that I can **avoid claim rejections and contact prescribers when necessary**.

**US-4**: As a pharmacy technician, I want to **see DAW (Dispense As Written) codes** and understand if substitution is allowed, so that I can **follow prescriber mandates correctly**.

### Pharmacist Stories

**US-5**: As a pharmacist, I want to **find active alternative NDCs** when an e-prescription contains an obsolete NDC, so that I can **fill the prescription with the correct product**.

**US-6**: As a pharmacist, I want to **calculate the correct dispense quantity** when using a different package size than prescribed, so that I can **ensure the patient receives the correct days' supply**.

**US-7**: As a pharmacist, I want to **verify NDC formatting is correct** before submitting insurance claims, so that I can **avoid format-related rejections**.

**US-8**: As a pharmacist, I want to **see all active NDCs** for a given drug name, strength, and form, so that I can **select the one that matches my current inventory**.

**US-9**: As a pharmacist, I want **controlled substances to be flagged for additional review**, so that I can **ensure DEA compliance and proper documentation**.

**US-10**: As a pharmacist, I want to **validate compound prescriptions** with ingredient-level NDC checking, so that I can **ensure all components are available and active**.

**US-11**: As a pharmacist, I want to **review archived prescriptions** with full audit trail, so that I can **reference past decisions if questions arise**.

---

## User Workflow

### Authentication and Access

1. **Sign Up / Login**
   - Users create account with email and password
   - Simple authentication (no complex roles for MVP)
   - Session-based access with reasonable timeout
   - Each user has isolated data silo (no shared data between users)

2. **Dashboard**
   - View current prescription queue (pending review)
   - Access archived prescriptions
   - Generate demo data for testing/training
   - View personal activity statistics

3. **Batch Processing Flow**

   ```
   Load Demo/Upload Batch → System Validates All → View Results →
   Filter by Status → Review Individual Prescriptions →
   Make Decision → Archive (never delete) → Next Prescription
   ```

4. **Archive System**
   - Reviewed prescriptions are **archived**, not deleted
   - Full audit trail maintained indefinitely
   - Searchable by date, severity, decision
   - Includes user ID, timestamp, decision, and notes

### Prescription Review States

**Auto-Approved ✓**

- Perfect NDC match
- No DAW restrictions
- No controlled substance
- No refill issues
- Automatically archived with approval status

**Manual Review Required ⚠️**

- Any NDC mismatch
- All controlled substances (even perfect matches)
- All compound prescriptions
- DAW code violations
- Refill count exceeded
- Invalid/obsolete NDCs

---

## Prescription Types and Handling

### 1. Standard Prescriptions

Normal medications with single NDC codes. Validated through FDA NDC Directory and RxNorm APIs.

### 2. Compound Medications

**Characteristics:**

- Use special NDC: `99999-9999-99` (compound indicator)
- Include list of ingredient NDCs with quantities
- Each ingredient validated individually

**Handling:**

- Always route to manual review (cannot auto-approve)
- Validate each ingredient NDC for active/obsolete status
- Display ingredient-level validation results
- Flag if any ingredient is obsolete or invalid
- UI Badge: 🟦 COMPOUND PRESCRIPTION

**Example:** Pain cream with Lidocaine 5% + Ketoprofen 10% + Cyclobenzaprine 2%

### 3. Controlled Substances (DEA Scheduled)

**Characteristics:**

- Have normal NDCs (linked to DEA schedule in database)
- Schedule I-V classification (II most restricted)
- Strict refill rules based on schedule

**Handling:**

- **Always require manual review** (even on perfect NDC match)
- Display DEA schedule prominently
- Show refill restrictions
- Validate refill rules:
  - Schedule II: NO refills allowed
  - Schedule III-V: Max 5 refills within 6 months
- UI Badge: 🔒 CONTROLLED SUBSTANCE - Schedule [II/III/IV/V]

**Refill Violations:**

- Schedule II with any refill = CRITICAL error
- Any schedule with refills > 5 = WARNING
- Refill count exceeds authorized = WARNING

### 4. DAW (Dispense As Written) Codes

**NCPDP Standard Codes:**

| Code | Meaning                                    | Substitution?   |
| ---- | ------------------------------------------ | --------------- |
| 0    | No product selection indicated             | Allowed         |
| 1    | **Substitution NOT allowed by prescriber** | **NOT Allowed** |
| 2    | Patient requested product                  | Allowed         |
| 3    | Pharmacist selected product                | Allowed         |
| 4    | Generic not in stock                       | Allowed         |
| 5    | Brand dispensed as generic                 | Allowed         |
| 6    | Override                                   | Allowed         |
| 7    | **Brand mandated by law**                  | **NOT Allowed** |
| 8    | Generic not available in marketplace       | Allowed         |
| 9    | Other                                      | Allowed         |
| A    | Multi-payer brand/reference conflict       | Allowed         |

**Impact on Validation:**

**DAW 1 or DAW 7:**

- ONLY exact NDC match is acceptable
- Any mismatch = CRITICAL error
- Even AB-rated therapeutic equivalents are rejected
- Must contact prescriber for new prescription if NDC doesn't match

**DAW 0, 2-6, 8-9, A:**

- AB-rated therapeutic equivalents acceptable
- Brand vs generic substitution allowed (with pharmacist review)
- Different manufacturers allowed if AB-rated

### 5. Refill Tracking

**NCPDP Fields:**

- **Fill Number**: "00" = new prescription, "01"-"99" = refill number
- **Refills Authorized**: 0-99 (prescriber authorization count)
- **Prescription Origin**: 1=written, 2=telephone, 3=electronic, 4=fax

**Validation Rules:**

- Flag if fillNumber > refillsAuthorized
- Cross-check controlled substance refill rules
- Display refill status in prescription details

---

## Match Status and Severity Levels

### Match Status Types

**Perfect Match ✓**

- Calculated NDC exactly matches provided NDC
- All details align (drug, strength, form, manufacturer)
- Action: Auto-approve (unless controlled substance or compound)

**Near Match 🟡**

- Same drug, strength, and form
- Different manufacturer
- FDA AB-rated therapeutic equivalents
- Example: Generic Lisinopril from Accord vs Amneal
- Action: Manual review (warning level)

**Partial Match 🟡**

- Same active ingredient and strength
- Brand vs generic (AB-rated)
- Different package sizes
- Example: Generic Atorvastatin vs brand Lipitor
- Action: Manual review (warning level)

**Mismatch 🔴**

- Different drugs entirely
- Different strengths or forms
- Not therapeutically equivalent
- Example: Lisinopril vs Metoprolol
- Action: Manual review (critical level)

**Invalid/Obsolete NDC 🔴**

- Provided NDC not found in FDA database
- NDC discontinued/obsolete
- NDC format invalid
- Action: Manual review (critical level)

### Severity Indicators

**🟢 Valid (Auto-Approved)**

- Perfect match, no restrictions
- No manual review needed

**🟦 Info (Manual Review - Routine)**

- Compound prescriptions with all valid ingredients
- Minor formatting issues (auto-correctable)

**🟡 Warning (Manual Review - Attention)**

- Near match (different manufacturer, AB-rated)
- Partial match (brand vs generic, AB-rated)
- Controlled substances with perfect match
- Refill count approaching limit

**🔴 Critical (Manual Review - Urgent)**

- DAW 1/7 violation (substitution not allowed)
- Complete drug mismatch
- Obsolete/invalid NDC
- Schedule II refill attempt (illegal)
- Refill count exceeded
- Compound with obsolete ingredient

---

## Auto-Approval vs Manual Review Logic

```
Decision Tree:

1. Is it a compound prescription?
   YES → MANUAL REVIEW (Info level)
   NO → Continue

2. Is it a controlled substance?
   YES → MANUAL REVIEW (Warning level minimum)
   NO → Continue

3. Does fillNumber > refillsAuthorized?
   YES → MANUAL REVIEW (Warning level)
   NO → Continue

4. Is it Schedule II with fillNumber ≠ "00"?
   YES → MANUAL REVIEW (Critical level)
   NO → Continue

5. Does calculated NDC = provided NDC?
   YES → AUTO-APPROVE ✓
   NO → Continue

6. Is DAW code 1 or 7?
   YES → MANUAL REVIEW (Critical level - no substitution allowed)
   NO → Continue

7. Are they AB-rated therapeutic equivalents?
   YES → MANUAL REVIEW (Warning level - substitution allowed)
   NO → MANUAL REVIEW (Critical level - different drugs)
```

---

## Core Functional Requirements

### P0 (Must Have)

#### 1. User Authentication

- User sign up with email and password
- Secure login with session management
- Password hashing (bcrypt)
- User data isolation (each user has own silo)
- No shared data between users
- Session timeout after reasonable period

#### 2. NDC Validation

- Accept NDC input (10, 11, or 12 digit formats)
- Query FDA NDC Directory to check status (active, obsolete, invalid)
- Display NDC status, drug name, strength, dosage form, manufacturer
- Show discontinuation date for obsolete NDCs
- Identify replacement NDC if available
- Look up DEA schedule if controlled substance

#### 3. NDC-Description Reconciliation

- Accept both drug description AND NDC from e-prescription
- Perform bidirectional lookup:
  - Description → calculated NDC (via RxNorm + FDA)
  - Provided NDC → description (via FDA lookup)
- Compare both results side-by-side
- Flag mismatches with clear explanation
- Check FDA Orange Book for AB-rating (therapeutic equivalence)

#### 4. Compound Prescription Handling

- Recognize compound indicator NDC (99999-9999-99)
- Accept list of ingredient NDCs with quantities
- Validate each ingredient NDC individually
- Display ingredient-level results
- Flag obsolete or invalid ingredients
- Always route to manual review (cannot auto-approve)

#### 5. Controlled Substance Detection and Handling

- Identify controlled substances via DEA schedule lookup
- Display DEA schedule (II, III, IV, V) prominently
- **Always route to manual review** (even if perfect NDC match)
- Show refill restrictions based on schedule
- Validate refill compliance:
  - Schedule II: No refills allowed (fillNumber must be "00")
  - Schedule III-V: Max 5 refills
- Flag illegal Schedule II refill attempts as CRITICAL

#### 6. DAW Code Validation

- Parse DAW code from prescription (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, A)
- Display DAW meaning in plain language
- Apply substitution rules:
  - DAW 1 or 7: Only exact NDC match acceptable
  - Other codes: AB-rated substitutions allowed
- Flag DAW 1/7 violations as CRITICAL
- Show pharmacist considerations based on DAW code

#### 7. Refill Tracking and Validation

- Parse fill number ("00" = new, "01"-"99" = refill)
- Parse refills authorized (0-99)
- Validate refill count doesn't exceed authorization
- Cross-check against controlled substance rules
- Display refill status clearly
- Flag refill violations as WARNING or CRITICAL

#### 8. Auto-Approval Logic

- Implement decision tree (see "Auto-Approval vs Manual Review Logic" section)
- Auto-approve only if:
  - Perfect NDC match
  - NOT a compound
  - NOT a controlled substance
  - No DAW 1/7 restrictions
  - No refill violations
- All other cases route to manual review

#### 9. Manual Review Interface

- Display prescriptions requiring review with severity badges
- Show side-by-side comparison:
  - Left: Written description → calculated NDC + details
  - Right: Provided NDC → lookup details
- Show comparison analysis (what matches, what differs)
- Display AB-rating status if applicable
- Show DAW code and implications
- For compounds: show ingredient list with status
- For controlled substances: show DEA requirements
- Decision options:
  - Approve with calculated NDC
  - Approve with provided NDC
  - Reject - contact prescriber
- Optional notes field
- Navigate between prescriptions (previous/next)

#### 10. Archive System

- **Archive, never delete** reviewed prescriptions
- Store full audit trail:
  - User ID and name
  - Timestamp
  - Original prescription data
  - Validation results
  - Decision made
  - Notes (if any)
- Searchable by date, severity, status, decision
- Filter archived prescriptions
- View full details of past decisions

#### 11. Batch Processing

- Load demo data (JSON) for testing/training
- Process 100 prescriptions simultaneously
- Display summary statistics:
  - Auto-approved count
  - Critical review count
  - Warning review count
  - Info review count
- Filter view by severity
- Click into individual prescriptions for review

#### 12. Quantity Calculator

- Parse SIG (prescribing instructions) to extract dosing frequency
- Support standard pharmacy abbreviations (qd, bid, tid, qid, etc.)
- Calculate total quantity needed: dosing × days' supply
- Factor in selected NDC package size
- Display number of packages to dispense
- Warn if package size is wasteful (much larger than needed)

#### 13. NDC Format Validator

- Accept NDC in any format (10, 11, or 12 digits)
- Convert to standard 5-4-2 format with leading zeros
- Validate segmentation is correct
- Display formatted NDC ready for claims submission
- Auto-correct minor format issues

### P1 (Should Have - Future Phase)

#### 14. Audit Logging Export

- Export audit logs to CSV
- Date range filtering
- Include all prescription details and decisions

#### 15. Personal Analytics Dashboard

- Display user's validation statistics
- Show time spent on reviews
- Track most common issues encountered
- Show auto-approval vs manual review ratios

#### 16. Batch Upload from CSV

- Upload prescription batch from CSV file
- Map CSV columns to prescription fields
- Validate format before processing

### P2 (Nice to Have - Future Enhancements)

#### 17. Advanced RxNorm Integration

- Use RxNorm for fuzzy drug name matching
- Handle spelling variations intelligently
- Suggest alternatives for unrecognized drug names
- Enhanced brand/generic relationship mapping

#### 18. Demo Data Variations

- Generate multiple demo batch templates
- Customize demo data by specialty (cardiology, psychiatry, etc.)
- Difficulty levels (basic, intermediate, advanced edge cases)

---

## Out of Scope

The following are **explicitly excluded** from the initial release:

- OCR/document processing of paper or faxed prescriptions
- E-prescription system integration (direct feed from pharmacy management system)
- Inventory management or stock tracking
- Insurance formulary checking
- Drug interaction checking
- Therapeutic substitution suggestions
- Real-time claim processing or submission
- Patient-specific data storage
- Multi-facility management
- Mobile applications
- Prescriber quality tracking and reporting (identifying which prescriber offices send problematic NDCs)

---

## Technical Requirements

### Technology Stack

- **Language**: TypeScript
- **Framework**: SvelteKit (full-stack)
- **Frontend**: Svelte with component-based architecture
- **Backend**: SvelteKit API routes (serverless functions)
- **APIs**:
  - FDA NDC Directory API (drug validation)
  - RxNorm API (NIH/NLM) (drug normalization)
  - FDA Orange Book API (therapeutic equivalence/AB-rating)
  - DEA Schedule lookup (controlled substance classification)
  - OpenAI API (optional, for advanced SIG parsing)
- **Caching**: In-memory with TTL (time-to-live) for API responses
- **Deployment**: Google Cloud Platform (Cloud Run recommended)
- **Database**: PostgreSQL (GCP Cloud SQL)
  - User accounts and authentication
  - Prescription queue and archive
  - Audit logs with full trail
- **Authentication**: Bcrypt password hashing, session management

### Architecture Principles

- **User Data Isolation**: Each user has own data silo, no shared prescriptions
- **API-First for Drug Data**: External APIs for NDC/drug info (no local medication database)
- **Daily NDC Refresh**: Cache NDC data with 24-hour TTL minimum
- **Modular Design**: Separate validation, lookup, calculation, and UI components
- **Responsive Design**: Desktop and tablet optimized
- **Archive, Never Delete**: All reviewed prescriptions stored permanently
- **Security First**: No PHI storage, proper authentication, audit logging

### Performance Requirements

- **Response Time**: <2 seconds for single NDC validation
- **Batch Processing**: Handle up to 100 NDCs in <10 seconds
- **API Caching**: Reduce external API calls through intelligent caching
- **Concurrent Users**: Support 50+ simultaneous users without degradation
- **Uptime**: 99.5% availability during business hours

### Security & Compliance

- **Authentication Required**: Secure login for all users
- **Password Security**: Bcrypt hashing (minimum 12 rounds)
- **Session Management**: Secure HTTP-only cookies, CSRF protection
- **No PHI Storage**: Tool handles only drug/NDC data, no patient information
- **HIPAA Considerations**: Design to be HIPAA-compliant when integrated
- **Audit Logging**: All calculations logged with user ID for liability protection
- **Data Transmission**: HTTPS only in production
- **Input Validation**: Sanitize all user inputs to prevent injection attacks
- **User Data Isolation**: Users cannot access other users' data
- **Rate Limiting**: Prevent brute force login attempts

### Data Requirements

- **FDA NDC Directory**: Updated daily via API (cache with 24hr TTL)
- **FDA Orange Book**: AB-rating data for therapeutic equivalence checking
- **RxNorm Database**: Access via live API for drug normalization
- **DEA Schedule Data**: Controlled substance classifications
- **Standard Abbreviations**: Pharmacy SIG abbreviation table (qd, bid, tid, qid, prn, po, etc.)
- **DAW Code Definitions**: NCPDP standard DAW code meanings
- **Audit Logs**: Retain indefinitely (archived prescriptions never deleted)
- **Demo Data**: JSON file with 100 comprehensive test prescriptions

---

## User Interface Requirements

### Core Workflows

#### Workflow 1: Single Prescription Validation

```
1. User enters e-prescription data (drug description, NDC, quantity, SIG, days supply)
2. System validates NDC and checks against drug description
3. System displays:
   - ✓ Valid match OR ⚠️ Issue detected
   - NDC status (active/obsolete/invalid)
   - If obsolete: suggested replacements
4. User selects correct NDC (if needed)
5. System calculates dispense quantity
6. User confirms and logs calculation
```

#### Workflow 2: NDC Lookup

```
1. User enters drug name, strength, dosage form
2. System normalizes drug name via RxNorm
3. System retrieves all active NDCs from FDA directory
4. User filters/sorts results
5. User selects desired NDC
6. System displays full NDC details and formatting
```

#### Workflow 3: Batch Validation

```
1. User pastes list of NDCs (from daily prescription queue)
2. System validates all NDCs
3. System displays summary with color coding:
   - Green: Active and valid
   - Yellow: Format issues (auto-correctable)
   - Red: Obsolete or invalid
4. User clicks on problematic entries for details
5. System provides recommendations for each
```

### Design Principles

- **Clarity Over Features**: Simple, focused interface
- **Pharmacy-Centric Language**: Use terminology familiar to pharmacists
- **Error Prevention**: Clear warnings before irreversible actions
- **Accessibility**: WCAG 2.1 AA compliance
- **Speed Optimization**: Minimal clicks to complete tasks

### Key UI Components

1. **Validation Form**: Clean input fields with inline validation
2. **Results Display**: Clear status indicators, color-coded
3. **Alternative NDC Selector**: Filterable, sortable table/list
4. **Quantity Calculator**: Visual display of calculation logic
5. **Format Helper**: Side-by-side display of input vs formatted output
6. **Dashboard**: Simple metrics and charts

---

## Disclaimers & Legal Safeguards

### User-Facing Disclaimers

**Primary Disclaimer** (displayed prominently):

```
IMPORTANT: This tool provides calculation and validation assistance
based on FDA and RxNorm databases. All results must be verified by
a licensed pharmacist. This tool does not replace professional
judgment. Final verification and dispensing decisions are the sole
responsibility of the pharmacist.
```

### Operational Boundaries

- **Information Only**: Tool provides data, does not make clinical decisions
- **No Prescribing**: Never suggests changing prescriptions
- **No Interpretation**: Flags ambiguities for manual review
- **Exact Matching**: Only suggests exact drug equivalents (same active ingredient, strength, form)
- **Human Verification**: All outputs require pharmacist review

### Audit Protection

- Log all calculations to support liability defense
- Timestamp all operations
- Record tool version for future reference
- No PHI to reduce compliance burden

---

## Implementation Phases

### Phase 1: Core Validation (Weeks 1-3)

- Single NDC validation
- NDC status checking (active/obsolete)
- NDC format validator
- Basic UI with validation form
- FDA API integration

### Phase 2: Lookup & Calculation (Weeks 4-5)

- Drug name lookup (find NDCs by name)
- RxNorm integration for normalization
- Quantity calculator
- NDC-description reconciliation
- Enhanced UI with results display

### Phase 3: Batch & Reporting (Weeks 6-7)

- Batch validation feature
- Audit logging implementation
- Basic admin dashboard
- Export functionality
- Performance optimization

### Phase 4: Polish & Deploy (Week 8)

- User acceptance testing
- Bug fixes and refinements
- Documentation
- GCP deployment
- Training materials

---

## Success Criteria

### Launch Criteria

- All P0 requirements implemented and tested
- Response time <2 seconds for 95% of queries
- Zero critical bugs in UAT
- Positive feedback from pilot users (3+ pharmacists)
- Documentation complete

### Post-Launch

- 50+ prescriptions validated in first week
- User satisfaction score 4+/5
- Measurable time savings reported by users
- No data security incidents
- Clear roadmap for Phase 2 enhancements

---

## Appendix

### Glossary

**Drug & NDC Terms:**

- **NDC**: National Drug Code - unique 10-11 digit identifier for drugs
- **Representative NDC**: Generic NDC code representing a drug category (often outdated in e-prescriptions)
- **Obsolete NDC**: NDC for discontinued product or package
- **5-4-2 Format**: Standard NDC format (labeler-product-package) with leading zeros
- **AB-Rated**: FDA designation for therapeutically equivalent drugs that may be substituted
- **Orange Book**: FDA publication listing approved drugs and therapeutic equivalence evaluations

**Prescription Standards:**

- **NCPDP SCRIPT**: Electronic prescribing standard for transmitting prescriptions
- **E-Prescription**: Electronically transmitted prescription (vs paper/phone/fax)
- **SIG**: Prescribing instructions (from Latin "signatura") - e.g., "Take 1 tablet daily"
- **DAW Code**: Dispense As Written code - indicates if substitution is allowed
- **Fill Number**: "00" for new prescription, "01"-"99" for refills

**Pharmacy Abbreviations:**

- **qd**: Once daily
- **bid**: Twice daily
- **tid**: Three times daily
- **qid**: Four times daily
- **prn**: As needed
- **po**: By mouth

**Drug Classification:**

- **RxNorm**: Normalized naming system for medications (NIH/NLM)
- **RxCUI**: RxNorm Concept Unique Identifier
- **DEA Schedule**: Controlled substance classification (I-V, II most restricted)
- **C-II, C-III, C-IV, C-V**: Shorthand for Schedule II, III, IV, V controlled substances
- **Compound**: Custom medication prepared by combining multiple ingredients

**System Terms:**

- **Auto-Approve**: System automatically approves perfect matches (non-controlled, non-compound)
- **Manual Review**: Pharmacist must review and make decision
- **Archive**: Permanent storage of reviewed prescriptions (never deleted)
- **Severity Levels**: Valid (green), Info (blue), Warning (yellow), Critical (red)

### References

- [FDA NDC Directory](https://www.fda.gov/drugs/drug-approvals-and-databases/national-drug-code-directory)
- [FDA Orange Book](https://www.fda.gov/drugs/drug-approvals-and-databases/approved-drug-products-therapeutic-equivalence-evaluations-orange-book)
- [NCPDP SCRIPT Standard](https://www.ncpdp.org/)
- [NCPDP DAW Codes](https://www.ncpdp.org/)
- [RxNorm API Documentation](https://rxnav.nlm.nih.gov/RxNormAPIs.html)
- [DEA Controlled Substances](https://www.dea.gov/drug-information/csa)
- Analysis of National Drug Code Identifiers in Ambulatory E-Prescribing (2015)

---

**Document Version**: 3.0
**Last Updated**: 2025-11-12
**Status**: Final - Ready for Implementation
**Changes from v2.0**: Added authentication requirements, prescription type handling (compounds, controlled substances), DAW codes, refill tracking, severity levels, auto-approval logic, archive system
