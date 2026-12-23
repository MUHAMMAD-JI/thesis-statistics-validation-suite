# ScholarCalc validation (re-run on plugin v1.7.0 source, 2026-11-06)

Re-run 2026-11-06 09:2x (UTC+5): `node validate.js` (Node v24.22.1) on a temp copy of the v1.7.0 source tree against the existing `ref.json` -> `checks 375 fail 0`. ref.json was NOT regenerated (Python scipy/statsmodels/pingouin are not installed on this box), so these are numerical checks of sc-core.js against stored reference values only; they do not cover UI, WordPress/PHP, page sync or deployment.

Reference: Python scipy / statsmodels / pingouin 0.7 / scikit-posthocs. make_ref.py → ref.json; validate.js runs sc-core.js + jStat on the same data. Pass = abs or relative diff < 1e-4.

| Tool | Datasets | Checks | Passed | Max abs diff |
|---|---|---|---|---|
| Cronbach alpha | 3 | 9 | 9 | 4.8e-10 |
| Sample size | 3 | 9 | 9 | 2.3e-13 |
| Independent t | 3 | 21 | 21 | 2.3e-08 |
| Paired t | 3 | 6 | 6 | 1.1e-10 |
| One-way ANOVA | 3 | 9 | 9 | 2.3e-11 |
| Pearson | 3 | 12 | 12 | 4.2e-10 |
| Chi-square | 3 | 12 | 12 | 3.3e-14 |
| Cohen's d | 3 | 6 | 6 | 0.0e+00 |
| Power analysis | 4 | 4 | 4 | 0.0e+00 |
| Descriptive | 3 | 21 | 21 | 7.1e-15 |
| Tukey HSD | 4 | 72 | 72 | 6.1e-10 |
| Tukey HSD (pingouin) | 4 | 18 | 18 | 1.4e-11 |
| Mann-Whitney U | 3 | 6 | 6 | 1.1e-16 |
| Wilcoxon signed-rank | 3 | 6 | 6 | 1.4e-16 |
| Kruskal-Wallis | 3 | 6 | 6 | 3.4e-16 |
| Dunn post hoc (Bonferroni) | 3 | 12 | 12 | 3.3e-16 |
| Spearman | 3 | 6 | 6 | 2.8e-14 |
| Linear regression | 3 | 45 | 45 | 1.9e-08 |
| Cohen's kappa | 3 | 15 | 15 | 3.6e-15 |
| Repeated-measures ANOVA | 4 | 40 | 40 | 9.1e-09 |
| RM ANOVA Bonferroni pairwise | 4 | 40 | 40 | 9.0e-10 |

**Total: 375 checks, 0 failures.**

Repeated-measures ANOVA Mauchly p uses the second-order chi-square approximation (as R mauchly.test and pingouin).




























