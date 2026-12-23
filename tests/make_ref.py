import json, numpy as np, scipy.stats as st, pingouin as pg, pandas as pd
from statsmodels.stats.power import TTestIndPower
rng=np.random.default_rng(42); out={}
# Cronbach: 3 datasets
cr=[]
for s,(n,k) in enumerate([(30,5),(50,8),(12,4)]):
    lat=rng.normal(size=n); m=np.clip(np.round(3+lat[:,None]*0.9+rng.normal(size=(n,k))*0.9),1,5)
    a,ci=pg.cronbach_alpha(pd.DataFrame(m))
    cr.append({"data":m.tolist(),"ref":{"alpha":a,"ciLow":1-(1-a)*st.f.ppf(.975,n-1,(n-1)*(k-1)),"ciHigh":1-(1-a)*st.f.ppf(.025,n-1,(n-1)*(k-1))}})  # Feldt CI unrounded (pingouin rounds to 3 dp)
out["cronbach"]=cr
# sample size
ss=[]
for conf,e,p,N in [(0.95,0.05,0.5,1000),(0.99,0.03,0.3,5000),(0.90,0.1,0.5,200)]:
    z=st.norm.ppf(1-(1-conf)/2); n0=z*z*p*(1-p)/e**2
    ss.append({"in":dict(confidence=conf,margin=e,p=p,N=N),"ref":{"n0":n0,"finiteRaw":n0/(1+(n0-1)/N),"yamaneRaw":N/(1+N*e*e)}})
out["sampleSize"]=ss
ti=[];tp=[];an=[];pe=[];de=[]
for s in range(3):
    x=np.round(rng.normal(50,10,20+s*5),2); y=np.round(rng.normal(55,12,18+s*7),2)
    r=st.ttest_ind(x,y); w=st.ttest_ind(x,y,equal_var=False); lv=st.levene(x,y,center='mean')
    ti.append({"x":x.tolist(),"y":y.tolist(),"ref":{"t":r.statistic,"p":r.pvalue,"tW":w.statistic,"pW":w.pvalue,"d":pg.compute_effsize(x,y,eftype='cohen'),"leveneF":lv.statistic,"leveneP":lv.pvalue}})
    a=np.round(rng.normal(70,8,15+s*5),2); b=np.round(a+rng.normal(2,4,len(a)),2); r=st.ttest_rel(a,b)
    tp.append({"x":a.tolist(),"y":b.tolist(),"ref":{"t":r.statistic,"p":r.pvalue}})
    gs=[np.round(rng.normal(mu,5,10+i*2+s),2) for i,mu in enumerate([20,22,25,21][:3+s%2])]
    r=st.f_oneway(*gs); df=pd.DataFrame({"v":np.concatenate(gs),"g":np.concatenate([[i]*len(g) for i,g in enumerate(gs)])})
    ao=pg.anova(df,dv="v",between="g",effsize="n2")
    an.append({"groups":[g.tolist() for g in gs],"ref":{"F":r.statistic,"p":r.pvalue,"eta2":float(ao["n2"][0])}})
    x=rng.normal(size=25+s*10); y=x*0.5+rng.normal(size=len(x)); r=st.pearsonr(x,y); ci=r.confidence_interval()
    pe.append({"x":x.tolist(),"y":y.tolist(),"ref":{"r":r.statistic,"p":r.pvalue,"ciLow":ci.low,"ciHigh":ci.high}})
    v=np.round(rng.gamma(2+s,3,40+s*20),2)
    de.append({"x":v.tolist(),"ref":{"mean":v.mean(),"sd":v.std(ddof=1),"median":float(np.median(v)),"q1":float(np.percentile(v,25)),"q3":float(np.percentile(v,75)),"skew":st.skew(v,bias=False),"kurt":st.kurtosis(v,bias=False)}})
out.update(tIndependent=ti,tPaired=tp,anova=an,pearson=pe,descriptive=de)
ch=[]
for t in [[[20,15],[30,35]],[[10,20,30],[25,15,10]],[[12,8,5,9],[7,14,10,6],[9,9,12,15]]]:
    c,p,dof,_=st.chi2_contingency(np.array(t),correction=False)
    ch.append({"table":t,"ref":{"chi2":c,"p":p,"df":dof,"cramerV":st.contingency.association(np.array(t),method='cramer')}})
out["chiSquare"]=ch
cd=[]
for m1,s1,n1,m2,s2,n2 in [(5.2,1.1,30,4.6,1.3,28),(100,15,50,92,14,45),(3.1,0.8,12,3.0,0.9,15)]:
    sp=np.sqrt(((n1-1)*s1**2+(n2-1)*s2**2)/(n1+n2-2)); d=(m1-m2)/sp
    cd.append({"in":dict(m1=m1,sd1=s1,n1=n1,m2=m2,sd2=s2,n2=n2),"ref":{"d":d,"g":pg.convert_effsize(d,'cohen','hedges',nx=n1,ny=n2)}})
out["cohensD"]=cd
pw=[]
for d,a,p,tails in [(0.5,0.05,0.8,2),(0.3,0.05,0.9,2),(0.8,0.01,0.8,2),(0.5,0.05,0.8,1)]:
    n=TTestIndPower().solve_power(effect_size=d,alpha=a,power=p,alternative='two-sided' if tails==2 else 'larger')
    pw.append({"in":dict(d=d,alpha=a,power=p,tails=tails),"ref":{"nPerGroup":int(np.ceil(n)),"nRaw":n}})
out["powerAnalysis"]=pw
json.dump(out,open("ref.json","w"))
# Tukey HSD
from statsmodels.stats.multicomp import pairwise_tukeyhsd
tk=[]
for s in range(4):
    sizes=[8+s,10,12+2*s,9][:3+s%2]; mus=[20,23,26,21][:len(sizes)]
    gs=[np.round(rng.normal(mu,4,n),2) for mu,n in zip(mus,sizes)]
    v=np.concatenate(gs); g=np.concatenate([[f"G{i}"]*len(x) for i,x in enumerate(gs)])
    r=pairwise_tukeyhsd(v,g)
    pairs=[{"diff":float(d),"p":float(p),"ciLow":float(lo),"ciHigh":float(hi)} for d,p,(lo,hi) in zip(r.meandiffs,r.pvalues,r.confint)]
    df=pd.DataFrame({"v":v,"g":g}); pt=pg.pairwise_tukey(df,dv="v",between="g")
    tk.append({"groups":[x.tolist() for x in gs],"ref":pairs,"pingouin_p":pt[[c for c in pt.columns if c.startswith("p")][-1]].tolist()})
out["tukey"]=tk
json.dump(out,open("ref.json","w"))
# ---- v1.2 tools ----
import scikit_posthocs as sp
import statsmodels.api as sm
from statsmodels.stats.inter_rater import cohens_kappa
from statsmodels.stats.outliers_influence import variance_inflation_factor
mw=[];wx=[];kw=[];spr=[];rg=[];kp=[]
for s in range(3):
    x=np.round(rng.normal(50,10,12+s*4)).tolist(); y=np.round(rng.normal(56,10,10+s*5)).tolist()  # rounding creates ties
    r=st.mannwhitneyu(x,y,alternative='two-sided',method='asymptotic',use_continuity=False)
    mw.append({"x":x,"y":y,"ref":{"U1":float(r.statistic),"p":float(r.pvalue)}})
    a=np.round(rng.normal(60,8,15+s*5)); b=np.round(a+rng.normal(2,4,len(a)))
    r=st.wilcoxon(a,b,zero_method='wilcox',correction=False,method='approx')
    wx.append({"x":a.tolist(),"y":b.tolist(),"ref":{"T":float(r.statistic),"p":float(r.pvalue)}})
    gs=[np.round(rng.normal(mu,6,9+i+s)).tolist() for i,mu in enumerate([20,24,27,22][:3+s%2])]
    r=st.kruskal(*gs); dn=sp.posthoc_dunn(gs,p_adjust='bonferroni').values
    kp_pairs=[float(dn[i][j]) for i in range(len(gs)) for j in range(i+1,len(gs))]
    kw.append({"groups":gs,"ref":{"H":float(r.statistic),"p":float(r.pvalue)},"dunn":kp_pairs})
    x=rng.normal(size=20+s*10); y=x**3+rng.normal(size=len(x)); r=st.spearmanr(x,y)
    spr.append({"x":x.tolist(),"y":y.tolist(),"ref":{"rho":float(r.statistic),"p":float(r.pvalue)}})
    k=1+s; X=rng.normal(size=(40+10*s,k)); yy=X@np.arange(1,k+1)*0.5+rng.normal(size=len(X))
    m=sm.OLS(yy,sm.add_constant(X)).fit()
    rg.append({"y":yy.tolist(),"X":X.T.tolist(),"ref":{"R2":m.rsquared,"adjR2":m.rsquared_adj,"F":float(m.fvalue),"pF":float(m.f_pvalue)},"b":m.params.tolist(),"se":m.bse.tolist(),"pv":m.pvalues.tolist(),"vif":[variance_inflation_factor(sm.add_constant(X),i) for i in range(1,k+1)]})
    cats=['A','B','C'][:2+s%2] if s<2 else ['1','2','3','4']
    r1=rng.choice(cats,40+s*10).tolist(); r2=[c if rng.random()<0.65 else rng.choice(cats) for c in r1]
    cs=sorted(set(r1+r2)); T=np.array([[sum(1 for a,b in zip(r1,r2) if a==ci and b==cj) for cj in cs] for ci in cs])
    res=cohens_kappa(T)
    kp.append({"r1":r1,"r2":r2,"ref":{"kappa":float(res.kappa),"se":float(res.std_kappa),"se0":float(res.std_kappa0),"z":float(res.z_value),"p":float(res.pvalue_two_sided)}})
out.update(mannWhitney=mw,wilcoxon=wx,kruskal=kw,spearman=spr,regression=rg,kappa=kp)
json.dump(out,open("ref.json","w"))

# ---- v1.3: repeated-measures ANOVA (pingouin) ----
import itertools
rng=np.random.default_rng(13)
rmsets=[ [[45,50,55,60],[42,46,52,55],[50,52,58,63],[38,45,47,52],[47,49,56,58],[44,50,51,59],[40,47,53,54],[48,51,55,62],[43,44,50,57],[46,52,57,61]] ]
rmsets.append(np.round(rng.normal([10,12,13],[2,3,4],size=(12,3)),1).tolist())
b=rng.normal(0,3,size=(15,1)); rmsets.append(np.round(b+rng.normal([20,21,23,22,25],[1,2,3,4,5],size=(15,5)),2).tolist())
rmsets.append(np.round(rng.normal([5,6],[1,1],size=(8,2)),2).tolist())
rm=[]
for M in rmsets:
    M=np.array(M,float); n,k=M.shape
    df=pd.DataFrame([{"s":i,"c":f"c{j}","y":M[i,j]} for i in range(n) for j in range(k)])
    a=pg.rm_anova(df,dv="y",within="c",subject="s",correction=True,detailed=True)
    r0=a.iloc[0]
    ref={"ssc":float(r0["SS"]),"sse":float(a.iloc[1]["SS"]),"F":float(r0["F"]),"p":float(r0["p_unc"]),"ng2":float(r0["ng2"])}
    W=M.copy()
    ref["gg"]=float(pg.epsilon(df,dv="y",within="c",subject="s",correction="gg"))
    ref["hf"]=float(pg.epsilon(df,dv="y",within="c",subject="s",correction="hf"))
    if k>2:
        sph=pg.sphericity(df,dv="y",within="c",subject="s")
        ref.update(W=float(sph.W),chi=float(sph.chi2),mp=float(sph.pval))
        ref["pGG"]=float(r0["p_GG_corr"])
    pt=pg.pairwise_tests(df,dv="y",within="c",subject="s",padjust="bonf")
    pcol=[c for c in pt.columns if c.startswith("p_corr") or c.startswith("p-corr")]; pcol=pcol[0] if pcol else "p_unc"; tcol="T"
    order={(f"c{i}",f"c{j}"):idx for idx,(i,j) in enumerate(itertools.combinations(range(k),2))}
    pr=[None]*len(order)
    for _,row in pt.iterrows():
        pr[order[(row["A"],row["B"])]]={"t":float(row[tcol]),"pAdj":float(row[pcol])}
    rm.append({"m":M.tolist(),"ref":ref,"pairs":pr})
out["rmAnova"]=rm
json.dump(out,open("ref.json","w"))
