# Assessment Data Module (School-level)

This module contains school-level student assessment results for:
- Comprehensive Rapid Literacy Assessment (CRLA)
- Early Language, Literacy and Numeracy Assessment (ELLNA)
- National Achievement Test (NAT)

for a selected set of schools only.

## Data Availability

| File | School Year |
|------|-------------|
| `crla_2025-26_selected.csv` | 2025-26 |
| `ellna_2023-24_selected.csv` | 2023-24 |
| `nat_2023-24_selected.csv` | 2023-24 |

## Variable Documentation

### CRLA

| Variable Name | Data Type | Description | Notes |
|---------------|-----------|-------------|-------|
| `school_id` | integer | 6-digit unique school identifier | Links to other school datasets |
| `region` | string | Administrative region name | |
| `division` | string | School division name | |
| `language` | string | Declared language of instruction | |
| `n_test_takers` | integer | Total number of students assessed | Across Grades 1 to 3 |
| `school_low_emerging_total` | integer | Number of students reading at Low Emerging level | |
| `school_high_emerging_total` | integer | Number of students reading at High Emerging level | |
| `school_developing_total` | integer | Number of students reading at Developing level | |
| `school_transitioning_total` | integer | Number of students reading at Transitioning level | |
| `school_at_grade_level_total` | integer | Number of students reading At Grade Level | |
| `school_low_emerging_percent` | float | Percentage of all students reading at Low Emerging level | `school_low_emerging_total / n_test_takers` |
| `school_high_emerging_percent` | float | Percentage of all students reading at High Emerging level | `school_high_emerging_total / n_test_takers` |
| `school_developing_percent` | float | Percentage of all students reading at Developing level | `school_developing_total / n_test_takers` |
| `school_transitioning_percent` | float | Percentage of all students reading at Transitioning level | `school_transitioning_total / n_test_takers` |
| `school_at_grade_level_percent` | float | Percentage of all students reading At Grade Level | `school_at_grade_level_total / n_test_takers` |
| `g1_mt_low_emerging` | integer | Number of Grade 1 students reading at Low Emerging level in Mother Tongue | |
| `g1_mt_high_emerging` | integer | Number of Grade 1 students reading at High Emerging level in Mother Tongue | |
| `g1_mt_developing` | integer | Number of Grade 1 students reading at Developing level in Mother Tongue | |
| `g1_mt_transitioning` | integer | Number of Grade 1 students reading at Transitioning level in Mother Tongue | |
| `g1_mt_at_grade_level` | integer | Number of Grade 1 students reading At Grade Level in Mother Tongue | |
| `g1_mt_total` | integer | Group total | |
| `g2_mt_low_emerging` | integer | Number of Grade 2 students reading at Low Emerging level in Mother Tongue | |
| `g2_mt_high_emerging` | integer | Number of Grade 2 students reading at High Emerging level in Mother Tongue | |
| `g2_mt_developing` | integer | Number of Grade 2 students reading at Developing level in Mother Tongue | |
| `g2_mt_transitioning` | integer | Number of Grade 2 students reading at Transitioning level in Mother Tongue | |
| `g2_mt_at_grade_level` | integer | Number of Grade 2 students reading At Grade Level in Mother Tongue | |
| `g2_mt_total` | integer | Group total | |
| `g2_fil_low_emerging` | integer | Number of Grade 2 students reading at Low Emerging level in Filipino | |
| `g2_fil_high_emerging` | integer | Number of Grade 2 students reading at High Emerging level in Filipino | |
| `g2_fil_developing` | integer | Number of Grade 2 students reading at Developing level in Filipino | |
| `g2_fil_transitioning` | integer | Number of Grade 2 students reading at Transitioning level in Filipino | |
| `g2_fil_at_grade_level` | integer | Number of Grade 2 students reading At Grade Level in Filipino | |
| `g2_fil_total` | integer | Group total | |
| `g3_mt_low_emerging` | integer | Number of Grade 3 students reading at Low Emerging level in Mother Tongue | |
| `g3_mt_high_emerging` | integer | Number of Grade 3 students reading at High Emerging level in Mother Tongue | |
| `g3_mt_developing` | integer | Number of Grade 3 students reading at Developing level in Mother Tongue | |
| `g3_mt_transitioning` | integer | Number of Grade 3 students reading at Transitioning level in Mother Tongue | |
| `g3_mt_at_grade_level` | integer | Number of Grade 3 students reading At Grade Level in Mother Tongue | |
| `g3_mt_total` | integer | Group total | |
| `g3_fil_low_emerging` | integer | Number of Grade 3 students reading at Low Emerging level in Filipino | |
| `g3_fil_high_emerging` | integer | Number of Grade 3 students reading at High Emerging level in Filipino | |
| `g3_fil_developing` | integer | Number of Grade 3 students reading at Developing level in Filipino | |
| `g3_fil_transitioning` | integer | Number of Grade 3 students reading at Transitioning level in Filipino | |
| `g3_fil_at_grade_level` | integer | Number of Grade 3 students reading At Grade Level in Filipino | |
| `g3_fil_total` | integer | Group total | |
| `g3_eng_low_emerging` | integer | Number of Grade 3 students reading at Low Emerging level in English | |
| `g3_eng_high_emerging` | integer | Number of Grade 3 students reading at High Emerging level in English | |
| `g3_eng_developing` | integer | Number of Grade 3 students reading at Developing level in English | |
| `g3_eng_transitioning` | integer | Number of Grade 3 students reading at Transitioning level in English | |
| `g3_eng_at_grade_level` | integer | Number of Grade 3 students reading At Grade Level in English | |
| `g3_eng_total` | integer | Group total | |

### ELLNA

| Variable Name | Data Type | Description | Notes |
|---------------|-----------|-------------|-------|
| `school_id` | integer | 6-digit unique school identifier | Links to other school datasets |
| `region` | string | Administrative region name | |
| `division` | string | School division name | |
| `language` | string | Declared language of instruction | |
| `n_test_takers` | integer | Number of students who took the test |  |
| `english_mps` | float | Mean Percentage Score in English | Range: 0-100. |
| `filipino_mps` | float | Mean Percentage Score in Filipino | Range: 0-100. |
| `numeracy_mps` | float | Mean Percentage Score in Numeracy | Range: 0-100. Schools with language `English/Filipino` do not take the Numeracy component. |
| `mother_tongue_mps` | float | Mean Percentage Score in Mother Tongue | Range: 0-100. Schools with language `English/Filipino` or `Tagalog` do not take the Mother Tongue component. |
| `overall_mps` | float | Total points correct over total possible points | |

### NAT

| Variable Name | Data Type | Description | Notes |
|---------------|-----------|-------------|-------|
| `school_id` | integer | 6-digit unique school identifier | Links to other school datasets |
| `region` | string | Administrative region name | |
| `division` | string | School division name | |
| `n_test_takers` | integer | Number of students who took the test |  |
| `filipino_mps` | float | Mean Percentage Score in Filipino | Range: 0-100. |
| `math_mps` | float | Mean Percentage Score in Mathematics | Range: 0-100. |
| `english_mps` | float | Mean Percentage Score in English | Range: 0-100. |
| `science_mps` | float | Mean Percentage Score in Science | Range: 0-100. |
| `araling_panlipunan_mps` | float | Mean Percentage Score in Araling Panlipunan | Range: 0-100. |
| `overall_mps` | float | Total points correct over total possible points |  |