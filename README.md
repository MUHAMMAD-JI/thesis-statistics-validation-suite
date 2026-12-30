# Thesis Statistics Validation Suite

Open test datasets, Python reference outputs and a validation script for the statistics procedures most used in theses and dissertations: reliability (Cronbach's alpha), sample size (Cochran and Yamane), t tests, ANOVA, correlation, chi-square, effect sizes, regression, non-parametric tests, inter-rater agreement and repeated-measures ANOVA.

The reference values were produced in Python with **scipy**, **statsmodels**, **pingouin** and **scikit-posthocs**. The suite then checks the JavaScript statistics engine behind the free [ScholarCalc thesis statistics calculators](https://scholarcalc.com) against those values. On the current release, **375 of 375 checks pass**, with every value within 0.0001 (absolute or relative) of the Python reference. The full per-calculator methodology is published at [scholarcalc.com/methodology-accuracy](https://scholarcalc.com/methodology-accuracy/).

> These are synthetic test datasets generated with fixed random seeds (`numpy` seeds 42 and 13). They contain no real participant data.

## Free widgets and APA 7 cheat sheet (new in v1.1.0)

Live on GitHub Pages: **[Thesis Statistics Formulas & APA 7 Quick Reference](https://muhammad-ji.github.io/thesis-statistics-validation-suite/)**

| Resource | Live link | What it is |
|---|---|---|
| Sample Size Calculator widget | [widgets/sample-size-widget.html](https://muhammad-ji.github.io/thesis-statistics-validation-suite/widgets/sample-size-widget.html) | Embeddable Cochran (infinite and finite population) and Yamane sample size calculator with worked steps |
| Which Statistical Test? selector widget | [widgets/test-selector-widget.html](https://muhammad-ji.github.io/thesis-statistics-validation-suite/widgets/test-selector-widget.html) | Embeddable decision tree that recommends a statistical test and links to the matching calculator |
| APA 7 Statistical Reporting Cheat Sheet | [ScholarCalc_APA7_Statistical_Reporting_Cheat_Sheet.pdf](https://muhammad-ji.github.io/thesis-statistics-validation-suite/ScholarCalc_APA7_Statistical_Reporting_Cheat_Sheet.pdf) | Free, printable 2-page PDF: APA 7 reporting templates, worked example sentences and quick formatting rules |

Both widgets are self-contained (no external scripts, cookies or tracking). Librarians, supervisors and instructors may embed them; please keep the "Powered by ScholarCalc" credit line.

**Embed the Sample Size Calculator:**

~~~html
<iframe src="https://muhammad-ji.github.io/thesis-statistics-validation-suite/widgets/sample-size-widget.html"
        title="Sample Size Calculator (Cochran & Yamane) by ScholarCalc"
        width="100%" height="760" style="border:0; max-width:600px;"
        loading="lazy"></iframe>
<p style="font-size:13px;">Sample size calculator by <a href="https://scholarcalc.com/sample-size-calculator/">ScholarCalc</a></p>
~~~

**Embed the Statistical Test Selector:**

~~~html
<iframe src="https://muhammad-ji.github.io/thesis-statistics-validation-suite/widgets/test-selector-widget.html"
        title="Which Statistical Test Should I Use? by ScholarCalc"
        width="100%" height="720" style="border:0; max-width:600px;"
        loading="lazy"></iframe>
<p style="font-size:13px;">Statistical test selector by <a href="https://scholarcalc.com/which-statistical-test/">ScholarCalc</a></p>
~~~

Related ScholarCalc pages: [ScholarCalc home](https://scholarcalc.com) · [sample size calculators](https://scholarcalc.com/calculators/sample-size/) · [which statistical test](https://scholarcalc.com/which-statistical-test/) · [methodology and accuracy](https://scholarcalc.com/methodology-accuracy/).

## Why this exists

Students often paste data into an online calculator and copy the p value into Chapter 4 without knowing whether the tool uses the same conventions as SPSS or Python (for example, Levene's test centred on the mean, tie-corrected rank tests, or the second-order approximation for Mauchly's test). This repository makes those checks reproducible: you can run them yourself, or reuse the datasets and reference outputs to test any other calculator, spreadsheet or script.

## Contents

| Path | What it is |
|---|---|
| `tests/make_ref.py` | Generates the test datasets and reference outputs in Python (scipy, statsmodels, pingouin, scikit-posthocs) and writes `ref.json` |
| `tests/ref.json` | Test datasets with their Python reference values |
| `tests/validate.js` | Runs the ScholarCalc engine (`src/sc-core.js` + jStat) on the same data and compares every statistic |
| `tests/VALIDATION.md` | Validation notes |
| `data/scholarcalc_375_validation_benchmarks.csv` | All 375 checks: tool, dataset, statistic, ScholarCalc value, Python reference, absolute difference, pass/fail |
| `data/validation-results.json` | The same results in JSON |
| `src/sc-core.js` | The statistics engine used by the ScholarCalc calculators (runs in browser and Node) |
| `vendor/jstat.min.js` | jStat 1.9.6 (MIT), used for distribution functions |
| `docs/` | Formula and APA 7 quick-reference sheet (also published on GitHub Pages) |
| `docs/widgets/` | Embeddable Sample Size Calculator and Statistical Test Selector widgets (GitHub Pages) |
| `docs/ScholarCalc_APA7_Statistical_Reporting_Cheat_Sheet.pdf` | Printable 2-page APA 7 statistical reporting cheat sheet |

## Run the validation

Requires Node.js 18 or later. No npm install is needed.

```bash
git clone https://github.com/MUHAMMAD-JI/thesis-statistics-validation-suite.git
cd thesis-statistics-validation-suite/tests
node validate.js
# expected: checks 375 fail 0
```

A check passes when the absolute difference is below 1e-4, or the relative difference is below 1e-4.

To regenerate the reference values in Python:

```bash
pip install numpy pandas scipy statsmodels pingouin scikit-posthocs
cd tests && python make_ref.py
```

## Validation summary

| Procedure | Datasets | Checks | Passed | Max abs diff |
|---|---|---|---|---|
| Cronbach's alpha | 3 | 9 | 9 | 4.8e-10 |
| Sample size (Cochran, finite population, Yamane) | 3 | 9 | 9 | 2.3e-13 |
| Independent t test (Student, Welch, Cohen's d, Levene) | 3 | 21 | 21 | 2.3e-08 |
| Paired t test | 3 | 6 | 6 | 1.1e-10 |
| One-way ANOVA | 3 | 9 | 9 | 2.3e-11 |
| Pearson correlation | 3 | 12 | 12 | 4.2e-10 |
| Chi-square test of independence | 3 | 12 | 12 | 3.3e-14 |
| Cohen's d and Hedges' g | 3 | 6 | 6 | 0.0e+00 |
| Power analysis (independent t) | 4 | 4 | 4 | 0.0e+00 |
| Descriptive statistics | 3 | 21 | 21 | 7.1e-15 |
| Tukey HSD (statsmodels) | 4 | 72 | 72 | 6.1e-10 |
| Tukey HSD (pingouin) | 4 | 18 | 18 | 1.4e-11 |
| Mann-Whitney U | 3 | 6 | 6 | 1.1e-16 |
| Wilcoxon signed-rank | 3 | 6 | 6 | 1.4e-16 |
| Kruskal-Wallis | 3 | 6 | 6 | 3.4e-16 |
| Dunn post hoc (Bonferroni) | 3 | 12 | 12 | 3.3e-16 |
| Spearman correlation | 3 | 6 | 6 | 2.8e-14 |
| Linear regression (OLS, VIF) | 3 | 45 | 45 | 1.9e-08 |
| Cohen's kappa | 3 | 15 | 15 | 3.6e-15 |
| Repeated-measures ANOVA (incl. Mauchly, GG, HF) | 4 | 40 | 40 | 9.1e-09 |
| RM ANOVA Bonferroni pairwise | 4 | 40 | 40 | 9.0e-10 |
| **Total** | | **375** | **375** | |

Reference conventions: Levene's test is centred on the mean (as in SPSS); Mann-Whitney U and Wilcoxon use the asymptotic, tie-corrected approximation without continuity correction; chi-square uses no continuity correction; Mauchly's test uses the second-order chi-square approximation (as R `mauchly.test` and pingouin).

## Formula reference

Notation: *n* = sample size, *M* = mean, *s* = sample standard deviation (divisor *n* − 1), *k* = number of items or groups.

### Cronbach's alpha (internal consistency)

$$\alpha = \frac{k}{k-1}\left(1 - \frac{\sum_{i=1}^{k} s_i^2}{s_T^2}\right)$$

where $s_i^2$ is the variance of item *i* and $s_T^2$ is the variance of the total score. The standardized alpha uses the mean inter-item correlation $\bar r$: $\alpha_{std} = k\bar r / (1 + (k-1)\bar r)$.

Feldt 95% confidence interval, with $df_1 = n-1$ and $df_2 = (n-1)(k-1)$:

$$\left[\,1-(1-\alpha)F_{.975}(df_1, df_2),\;\; 1-(1-\alpha)F_{.025}(df_1, df_2)\,\right]$$

Common rule of thumb: ≥ .90 excellent, ≥ .80 good, ≥ .70 acceptable, ≥ .60 questionable. Calculator: [Cronbach's alpha calculator](https://scholarcalc.com/cronbach-alpha-calculator/).

### Sample size for a proportion: Cochran and Yamane

Cochran (infinite or large population):

$$n_0 = \frac{z^2\,p(1-p)}{e^2}$$

Cochran with finite population correction:

$$n = \frac{n_0}{1 + \frac{n_0 - 1}{N}}$$

Yamane (95% confidence, *p* = .5 implied):

$$n = \frac{N}{1 + N e^2}$$

Example from the benchmark set: 95% confidence, *e* = .05, *p* = .5 gives $n_0 = 384.15$ (385 rounded up). For *N* = 1,000 the finite-population Cochran value is 277.73 (278) and Yamane gives 285.71 (286). Calculator: [sample size calculator](https://scholarcalc.com/sample-size-calculator/); guide: [sample size for a thesis](https://scholarcalc.com/guides/sample-size-for-thesis/).

### Independent-samples t test

Student's t (equal variances), $df = n_1 + n_2 - 2$:

$$s_p^2 = \frac{(n_1-1)s_1^2 + (n_2-1)s_2^2}{n_1+n_2-2}, \qquad t = \frac{M_1 - M_2}{s_p\sqrt{1/n_1 + 1/n_2}}$$

Welch's t (unequal variances):

$$t = \frac{M_1 - M_2}{\sqrt{s_1^2/n_1 + s_2^2/n_2}}, \qquad df = \frac{(s_1^2/n_1 + s_2^2/n_2)^2}{\frac{(s_1^2/n_1)^2}{n_1-1} + \frac{(s_2^2/n_2)^2}{n_2-1}}$$

Use Levene's test to decide between them. Calculator: [independent t test calculator](https://scholarcalc.com/independent-t-test-calculator/).

### Paired-samples t test

With $d_i = x_i - y_i$ and $df = n - 1$:

$$t = \frac{\bar d}{s_d/\sqrt{n}}, \qquad d_z = \frac{\bar d}{s_d}$$

Calculator: [paired t test calculator](https://scholarcalc.com/paired-t-test-calculator/).

### One-way ANOVA

$$SS_B = \sum_j n_j (M_j - M)^2, \quad SS_W = \sum_j \sum_i (x_{ij} - M_j)^2, \quad F = \frac{SS_B/(k-1)}{SS_W/(N-k)}$$

$$\eta^2 = \frac{SS_B}{SS_B + SS_W}, \qquad \omega^2 = \frac{SS_B - (k-1)MS_W}{SS_B + SS_W + MS_W}$$

Follow a significant result with Tukey HSD for pairwise comparisons. Calculator: [one-way ANOVA calculator](https://scholarcalc.com/one-way-anova-calculator/).

### Pearson and Spearman correlation

$$r = \frac{\sum (x_i - \bar x)(y_i - \bar y)}{\sqrt{\sum (x_i-\bar x)^2 \sum (y_i-\bar y)^2}}, \qquad t = r\sqrt{\frac{n-2}{1-r^2}}$$

95% CI via Fisher's *z*: $z = \tfrac12\ln\frac{1+r}{1-r}$, $SE = 1/\sqrt{n-3}$, back-transformed with $\tanh$. Spearman's $\rho$ is Pearson's *r* on ranks (average ranks for ties); its CI uses the Bonett–Wright standard error $\sqrt{(1 + \rho^2/2)/(n-3)}$.

Calculators: [Pearson correlation calculator](https://scholarcalc.com/pearson-correlation-calculator/), [Spearman correlation calculator](https://scholarcalc.com/spearman-correlation-calculator/); guide: [Pearson vs Spearman](https://scholarcalc.com/guides/pearson-vs-spearman/).

### Effect sizes: Cohen's d and Hedges' g

$$d = \frac{M_1 - M_2}{s_p}, \qquad g = d\left(1 - \frac{3}{4(n_1+n_2) - 9}\right)$$

Cohen's conventional benchmarks: 0.2 small, 0.5 medium, 0.8 large. Calculator: [Cohen's d calculator](https://scholarcalc.com/cohens-d-calculator/); guide: [effect size interpretation](https://scholarcalc.com/guides/effect-size-interpretation/).

### Chi-square test of independence

$$\chi^2 = \sum \frac{(O - E)^2}{E}, \quad E = \frac{\text{row total} \times \text{column total}}{N}, \quad df = (R-1)(C-1), \quad V = \sqrt{\frac{\chi^2}{N \cdot \min(R-1, C-1)}}$$

Calculator: [chi-square calculator](https://scholarcalc.com/chi-square-calculator/).

## APA 7 reporting templates

Replace the bracketed values with your own results. Report exact p values to three decimals, and write *p* < .001 when smaller. Statistics that cannot exceed 1 in absolute value (*p* values, correlations, alpha) are written without a leading zero.

| Analysis | APA 7 template |
|---|---|
| Cronbach's alpha | Internal consistency of the [k]-item scale was [acceptable/good/excellent], α = [.], 95% CI [[.], [.]] (Feldt method), N = [n]. |
| Independent t test | An independent-samples t test showed that [group 1] (M = [.], SD = [.]) [scored higher/lower than / did not differ significantly from] [group 2] (M = [.], SD = [.]), t([df]) = [.], p = [.], 95% CI [[.], [.]], d = [.]. |
| Paired t test | A paired-samples t test showed that scores [after] (M = [.], SD = [.]) [were significantly higher/lower than / did not differ from] scores [before] (M = [.], SD = [.]), t([df]) = [.], p = [.], d_z = [.]. |
| One-way ANOVA | A one-way ANOVA showed a [significant / non-significant] effect of [factor] on [outcome], F([df1], [df2]) = [.], p = [.], η² = [.]. |
| Pearson correlation | There was a [weak/moderate/strong] [positive/negative] correlation between [X] and [Y], r([df]) = [.], p = [.], 95% CI [[.], [.]]. |
| Spearman correlation | A Spearman rank correlation showed [..], r_s([n]) = [.], p = [.]. |
| Chi-square | A chi-square test of independence showed [a significant / no significant] association between [A] and [B], χ²([df], N = [n]) = [.], p = [.], V = [.]. |

Worked example from benchmark dataset 1 of the paired t test (n = 15 pairs): condition A M = 68.90, SD = 8.36; condition B M = 71.92, SD = 8.01; *t*(14) = −2.50, *p* = .026, *d_z* = −0.65. The matching reference values are in `tests/ref.json`.

More APA 7 examples: [how to report a t test in APA](https://scholarcalc.com/guides/how-to-report-t-test-apa/), [how to report ANOVA in APA](https://scholarcalc.com/guides/how-to-report-anova-apa/).

## Choosing a test

If you are not sure which analysis fits your research question, the [which statistical test chooser](https://scholarcalc.com/which-statistical-test/) walks through the decision by number of groups, measurement level and design. The full list of tools is at [scholarcalc.com/calculators](https://scholarcalc.com/calculators/).

## Scope and limitations

- The checks compare numerical output on the stored test datasets. They do not test user interfaces or data entry.
- Validation covers the conventions listed above; another package may legitimately differ if it uses a continuity correction, exact p values for small samples, or median-centred Levene tests.
- Always check assumptions (normality, homogeneity of variance, independence) before interpreting a result.

## License

- Code (`src/`, `tests/*.js`, `tests/*.py`): MIT License.
- Data and documentation (`data/`, `tests/ref.json`, `docs/`, this README): CC BY 4.0.
- jStat (`vendor/jstat.min.js`) is © its authors and distributed under the MIT License.

Note: files in data/, docs/, tests/ref.json and README.md are additionally offered under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).

## Citation

ScholarCalc. (2026). *Thesis statistics validation suite: 375 benchmark checks against Python scipy, statsmodels and pingouin* [Data set and software]. https://scholarcalc.com/methodology-accuracy/
