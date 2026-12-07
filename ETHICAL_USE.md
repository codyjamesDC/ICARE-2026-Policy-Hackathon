# Responsible Use of Data, Algorithms, and AI

This policy applies to the ICARE 2026 open data repository, the EDU-MONEYTOR analysis and interface, and project communications including the video pitch. It complements the project’s [methodology](README.md#5-methodology) and [data source documentation](docs/DATA_DICTIONARY.md).

## Purpose and limits

EDU-MONEYTOR is a decision-support tool for reviewing reported local government Special Education Fund (SEF) data. Its scores, flags, rankings, and action groups identify records for follow-up. They are not findings of wrongdoing, measures of intent, audit conclusions, or instructions to reallocate funds. Human reviewers must examine source records and context before drawing conclusions or taking action. No consequential decision about an LGU, school, learner, or person should be made solely from this tool.

The current published scoring method is a deterministic, rules-based calculation over public data; it is not a trained machine-learning model. If machine-learning or generative AI is introduced into data processing or user-facing analysis, document its purpose, model or service, inputs, outputs, limitations, and human review before relying on it.

## Responsible data processing

- Preserve source files and record provenance, versions, transformations, assumptions, and known limitations. Cite the original agency and data dictionary when presenting a measure.
- Validate joins, units, dates, duplicate records, missingness, outliers, and reconciliation checks. Publish exceptions and coverage so users can see where data is incomplete or uncertain.
- Do not treat missing values as zero or as evidence of poor performance. Apply the documented coverage gates, suppression rules, peer groups, and thresholds consistently; disclose when available score components or weights differ.
- Interpret indicators narrowly. A collection–spending gap is not a cash balance; expenditure categories are not proof of misuse; peer percentiles are relative positions, not absolute standards; association is not causation.
- Check how geographic, income-class, and data-coverage differences affect comparisons. Review sensitivity to thresholds and assumptions before presenting rankings as robust.
- Do not silently change methodology or manually alter records to produce a preferred result. Explain corrections and retain an auditable record.

## Human review and accountability

People remain accountable for the design, operation, interpretation, and communication of this project. Reviewers should be able to trace a displayed flag to its source data, calculation, rule version, and limitation. Seek verification from the responsible agency or other primary records before making claims or recommending action. Correct errors promptly and record material corrections.

## Privacy and fair treatment

Use public, relevant, appropriately aggregated data. Do not collect or expose personal or sensitive information that is not needed for the stated purpose. Do not identify private individuals or make defamatory allegations. Public officials may be named only in their official capacity and with reliable sourcing. Describe structural patterns and institutional processes, not presumed motives or personal blame. Avoid language that stigmatizes communities or treats resource constraints as evidence of misconduct.

## Generative AI and automated assistance

AI tools may assist with coding, documentation, editing, visualization, or production, but their output is a draft that a responsible team member must verify. Check generated code against source data, documented rules, and reproducible results. Verify every factual claim, quotation, citation, chart label, and numerical value before publication. Do not submit confidential, personal, or restricted data to external AI services. Disclose material AI assistance when it shaped analytical methods, substantive claims, or published media; name the tool and describe its role where practical. Never present generated material as independently verified evidence.

## Video and public communication

The video pitch and other media must represent the actual product and evidence. Clearly distinguish observed data, calculated indicators, interpretation, and recommendations. Do not fabricate or alter data, charts, screenshots, testimonials, officials, or results in a way that could mislead viewers. Verify figures and on-screen text against the current pipeline outputs; identify illustrative or simulated material as such. If AI-generated or materially AI-edited visuals, narration, or other content is used, disclose that use in the video or its accompanying description when a viewer could reasonably mistake it for real footage, a real person, or a verified result. Respect privacy, consent, copyright, and source attribution.

## Transparency and citations

For external use, cite sources and explain the cleaning steps, definitions, assumptions, rule version, and limitations relevant to the claim. Include this notice when appropriate: *ICARE 2026 Policy Hackathon Open Data Repository, UP-NCPAG GRIT Labs.*
