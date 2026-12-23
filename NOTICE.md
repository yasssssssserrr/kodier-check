# Notice: third-party content

The MIT licence in LICENSE covers the code of this repository only. It does **not** cover the classification data in public/data/ (icd10gm2026.json, ops2026.json, icd10gm2026-texte.json, ops2026-texte.json).

That data is derived, with verbatim code titles, from the machine-readable ICD-10-GM 2026 and OPS 2026 files of the Bundesinstitut für Arzneimittel und Medizinprodukte (BfArM): Metadaten TXT and ClaML. These are official works under § 5 Abs. 2 UrhG and are passed on under the BfArM Downloadbedingungen (Stand 01.08.2025): § 62 UrhG (no alterations) and § 63 UrhG (source statements) apply. The binding reference edition is the BfArM PDF Systematisches Verzeichnis. The inclusions, exclusions and notes in the *-texte.json files keep the ClaML wording; only the XML markup is turned into plain text, and the few tables are replaced by a pointer to the PDF.

## Quellenangaben ICD-10-GM (Anhang zu den Downloadbedingungen, Band 1)

Die vorliegende Ausgabe beruht
(1) auf der vollständigen amtlichen Fassung der Internationalen statistischen Klassifikation der Krankheiten und verwandter Gesundheitsprobleme, 10. Revision, und
(2) auf der australischen ICD-10-AM, First Edition.
Die englischsprachige Originalausgabe zu (1) wurde 1992 von der Weltgesundheitsorganisation (WHO) veröffentlicht als International Statistical Classification of Diseases and Related Health Problems, Tenth Revision, Geneva, WHO, Vol. 1, 1992; die englischsprachige Originalausgabe zu (2) wurde 1998 vom australischen National Centre for Classification in Health veröffentlicht als Volume 1 of The International Statistical Classification of Diseases and Related Health Problems, 10th Revision, Australian Modification (ICD-10-AM), First Edition.
© zu (1): Weltgesundheitsorganisation (WHO) 1992
© zu (2): Commonwealth of Australia 1998
Der Generaldirektor der Weltgesundheitsorganisation (WHO) hat die Übersetzungsrechte für eine deutschsprachige Ausgabe an das Bundesinstitut für Arzneimittel und Medizinprodukte (BfArM) vergeben, das für die Übersetzung allein verantwortlich ist.
Das Commonwealth of Australia hat die Übersetzungsrechte für eine deutschsprachige Ausgabe an das Bundesinstitut für Arzneimittel und Medizinprodukte (BfArM) vergeben, das für die Übersetzung allein verantwortlich ist.
Herausgegeben vom Bundesinstitut für Arzneimittel und Medizinprodukte (BfArM) im Auftrag des Bundesministeriums für Gesundheit (BMG)
Die Erstellung bzw. der Druck erfolgt unter Verwendung der maschinenlesbaren Fassung des Bundesinstituts für Arzneimittel und Medizinprodukte (BfArM).

## Quellenangaben OPS (Anhang zu den Downloadbedingungen)

Herausgegeben vom Bundesinstitut für Arzneimittel und Medizinprodukte (BfArM) im Auftrag des Bundesministeriums für Gesundheit (BMG)
Die Erstellung bzw. der Druck erfolgt unter Verwendung der maschinenlesbaren Fassung des Bundesinstituts für Arzneimittel und Medizinprodukte (BfArM).

## Synthetic example files

public/beispiel/ contains invented cases (fictitious IK 999999999), written for this project from the InEK field description (Vereinbarung nach § 21 KHEntgG, Anlage, Fortschreibung vom 29.04.2026). No InEK example data is included.

## Schrift / font

The app bundles IBM Plex Sans (via @fontsource/ibm-plex-sans) under the SIL Open Font License 1.1; the licence text is in [public/IBM-Plex-Sans-OFL.txt](public/IBM-Plex-Sans-OFL.txt) and is served with the app. The colour and layout tokens follow the IBM design description in [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT); this project is not affiliated with IBM.
