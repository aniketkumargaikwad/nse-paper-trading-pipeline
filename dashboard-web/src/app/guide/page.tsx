import { PageHead } from "@/components/bits";
import { GLOSSARY } from "@/lib/glossary";
import { MAX_FALL, TARGET_MONTH } from "@/lib/format";

export const metadata = { title: "How it works" };

const TERMS: [string, string][] = [
  ["Avg a month", "avgMonth"], ["A year", "cagr"], ["Worst fall", "worstFall"], ["Luck score", "luckT"],
  ["Final year", "exam"], ["Paper trading", "paper"], ["Win rate", "winRate"], ["Profit factor", "profitFactor"],
  ["Reward : risk", "rewardRisk"], ["Trades a month", "tradesPerMonth"], ["Invested", "invested"],
  ["Verdict", "review"], ["vs paper rule", "leadOverRule"],
];

export default function Page() {
  return (
    <article className="guide">
      <PageHead title="How it works"
        lead="From an idea to real money, in the order a strategy must earn it. Nothing here trades real money: real money is your decision, and only after a strategy passes every step." />

      <ol className="steps big">
        <li><span className="step-label">An AI designs a strategy</span>
          <span className="step-when">Every research day it proposes up to five versions, each changing one thing, and learns from every earlier day&apos;s notes.</span></li>
        <li><span className="step-label">It is tested on history</span>
          <span className="step-when">17+ years including the 2008 crash, with costs. It passes only with {TARGET_MONTH}%+ a month on average, a worst fall within {MAX_FALL}%, and checks that the result is not luck or fine-tuning.</span></li>
        <li><span className="step-label">It is tested on the hidden final year</span>
          <span className="step-when">The most recent year is kept from the AI and opened once. The result is shown, but by your choice every history pass is paper-traded either way.</span></li>
        <li><span className="step-label">It is paper-traded</span>
          <span className="step-when">It trades forward from the next day with pretend money on real NSE prices, checked against NSE&apos;s own files every evening.</span></li>
        <li><span className="step-label">6-month review</span>
          <span className="step-when">Dropped if it is more than 5 points behind just holding the index. Stopped at any time if it falls more than 30% from its high.</span></li>
        <li><span className="step-label">12-month review</span>
          <span className="step-when">Passed only if it is ahead of the index with a worst fall within 30%. Only then is real money worth discussing.</span></li>
      </ol>

      <section>
        <h2>What the numbers mean</h2>
        <dl className="glossary">
          {TERMS.map(([label, k]) => (
            <div key={k}><dt>{label}</dt><dd>{GLOSSARY[k]}</dd></div>
          ))}
        </dl>
      </section>

      <section>
        <h2>Why most strategies fail</h2>
        <p>
          The honest record so far: momentum (holding what has risen most) is the one edge that holds up on NSE&apos;s own
          index histories, at roughly 15-20% a year. Getting {TARGET_MONTH}% a month while keeping the worst fall within
          {" "}{MAX_FALL}% is hard: most versions that reach the return fall too far in 2008, and most that fall less earn too little.
          Results that look far better usually come from testing on today&apos;s stock list, which quietly drops the companies that failed.
        </p>
      </section>
    </article>
  );
}
