"""Olcum sonuclarini ozetler ve rapor icin grafik uretir.

Kullanim:  python bench/analyze.py
Girdi:     results/load_runs.csv, results/coldstart.csv, results/crashtest.csv
           results/deployment_log.csv (kurulum surelerini elle doldurdugun dosya)
Cikti:     results/summary_*.csv  ve  results/fig_*.png
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

R = Path(__file__).resolve().parent.parent / "results"
ORDER = ["vps", "hosting", "vercel"]
LABELS = {"vps": "VPS (IaaS)", "hosting": "Node.js hosting\n(PaaS-like)", "vercel": "Vercel (FaaS)"}
COLORS = {"vps": "#3B6EA8", "hosting": "#D98C2B", "vercel": "#4E9A6A"}

plt.rcParams.update({"font.size": 9, "font.family": "serif", "figure.dpi": 200})


def present(df, col="platform"):
    return [p for p in ORDER if p in set(df[col])]


def bar_with_error(ax, platforms, means, stds, ylabel):
    x = range(len(platforms))
    ax.bar(x, means, yerr=stds, capsize=4, color=[COLORS[p] for p in platforms], edgecolor="black", linewidth=0.5)
    ax.set_xticks(list(x), [LABELS[p] for p in platforms])
    ax.set_ylabel(ylabel)
    ax.grid(axis="y", linestyle=":", linewidth=0.5)
    ax.set_axisbelow(True)
    for i, (m, s) in enumerate(zip(means, stds)):
        ax.text(i, m + (s if s == s else 0), f"{m:.1f}", ha="center", va="bottom", fontsize=7)


# 1) Yuk testi: 3 tekrarin ortalamasi ve standart sapmasi
f = R / "load_runs.csv"
if f.exists():
    df = pd.read_csv(f)
    metrics = ["req_per_s", "latency_p50_ms", "latency_p90_ms", "latency_p99_ms", "non2xx", "errors"]
    summary = df.groupby(["endpoint", "platform"])[metrics].agg(["mean", "std", "count"]).round(2)
    summary.to_csv(R / "summary_load.csv")
    print("\n=== Yuk testi ozeti (ortalama, std, tekrar sayisi) ===\n", summary)

    for endpoint in df["endpoint"].unique():
        sub = df[df["endpoint"] == endpoint]
        plats = present(sub)
        g = sub.groupby("platform")
        tag = "root" if endpoint == "/" else endpoint.strip("/")
        for metric, ylabel, name in [
            ("latency_p50_ms", "Median response time (ms)", "latency"),
            ("req_per_s", "Throughput (requests/s)", "throughput"),
        ]:
            fig, ax = plt.subplots(figsize=(3.4, 2.4))
            bar_with_error(ax, plats, [g[metric].mean()[p] for p in plats], [g[metric].std()[p] for p in plats], ylabel)
            ax.set_title(f"Endpoint {endpoint} (mean ± SD, n=3)", fontsize=8)
            fig.tight_layout()
            fig.savefig(R / f"fig_{name}_{tag}.png")
            plt.close(fig)

# 2) Soguk baslangic
f = R / "coldstart.csv"
if f.exists():
    df = pd.read_csv(f)
    summary = df.groupby("platform")[["first_ms", "warm_avg_ms", "cold_penalty_ms"]].agg(["mean", "std", "count"]).round(1)
    summary.to_csv(R / "summary_coldstart.csv")
    print("\n=== Soguk baslangic ozeti ===\n", summary)
    plats = present(df)
    g = df.groupby("platform")
    fig, ax = plt.subplots(figsize=(3.4, 2.4))
    w = 0.38
    xs = range(len(plats))
    ax.bar([x - w / 2 for x in xs], [g["first_ms"].mean()[p] for p in plats], w,
           yerr=[g["first_ms"].std()[p] for p in plats], capsize=3, label="First request after idle",
           color="#7F7F7F", edgecolor="black", linewidth=0.5)
    ax.bar([x + w / 2 for x in xs], [g["warm_avg_ms"].mean()[p] for p in plats], w,
           yerr=[g["warm_avg_ms"].std()[p] for p in plats], capsize=3, label="Warm requests (avg)",
           color="#D9D9D9", edgecolor="black", linewidth=0.5, hatch="//")
    ax.set_xticks(list(xs), [LABELS[p] for p in plats])
    ax.set_ylabel("Response time (ms)")
    ax.legend(fontsize=7, frameon=False)
    ax.grid(axis="y", linestyle=":", linewidth=0.5)
    ax.set_axisbelow(True)
    fig.tight_layout()
    fig.savefig(R / "fig_coldstart.png")
    plt.close(fig)

# 3) Cokme ve toparlanma
f = R / "crashtest.csv"
if f.exists():
    df = pd.read_csv(f)
    summary = df.groupby("platform").agg(
        runs=("run", "count"),
        recovered=("recovered", lambda s: (s == "yes").sum()),
        recovery_mean_s=("recovery_s", "mean"),
        recovery_std_s=("recovery_s", "std"),
        failed_polls_mean=("failed_polls", "mean"),
    ).round(2)
    summary.to_csv(R / "summary_crash.csv")
    print("\n=== Cokme / toparlanma ozeti ===\n", summary)

# 4) Kurulum sureleri (elle doldurulan dosya)
f = R / "deployment_log.csv"
if f.exists():
    df = pd.read_csv(f)
    if df["minutes"].notna().any():
        summary = df.groupby("platform").agg(steps=("step", "count"), total_minutes=("minutes", "sum"))
        summary.to_csv(R / "summary_deployment.csv")
        print("\n=== Kurulum ozeti ===\n", summary)

print("\nGrafikler ve ozetler results/ klasorunde.")
