import React, { useState, useEffect } from 'react';
import { BookOpen, CheckCircle2, Circle, ShieldCheck, ArrowRight } from 'lucide-react';
import { cn } from '../utils';

interface Lesson {
  id: string;
  title: string;
  duration: string;
  tag: string;
  body: string;
  takeaway: string;
}

const LESSONS: Lesson[] = [
  {
    id: 'paper-thesis',
    title: 'Write a trade thesis before buying',
    duration: '4 min',
    tag: 'Discipline',
    body: 'Paper trading works when every virtual order tests a clear hypothesis. Before clicking Buy, write down what catalyst you expect, how much capital you are risking, and what price level proves you wrong.',
    takeaway: 'Never enter a position without knowing the exit level first.',
  },
  {
    id: 'rsi-fomo',
    title: 'Spot late entries with RSI and volume',
    duration: '6 min',
    tag: 'Technicals',
    body: 'When a stock rallies past RSI 70 while daily volume begins to fade, buyers are often exhausting their momentum. TradeLab flags RSI above 75 on falling volume as a FOMO Peak so you can review whether you chased a move.',
    takeaway: 'Wait for a pullback toward RSI 45–55 instead of buying extended spikes.',
  },
  {
    id: 'falling-knife',
    title: 'Avoid catching a falling knife',
    duration: '5 min',
    tag: 'Risk control',
    body: 'A steep drop accompanied by rising volume signals institutional distribution rather than a cheap bargain. Averaging down before price stabilises compounds losses quickly.',
    takeaway: 'Let selling volume cool off and a support floor form before stepping in.',
  },
  {
    id: 'position-sizing',
    title: 'Size positions to survive mistakes',
    duration: '7 min',
    tag: 'Portfolio',
    body: 'Concentrating most of your ₹10,000 virtual cash into a single company turns one bad earnings print into a major drawdown. Spreading capital across sectors keeps single-stock risk bounded.',
    takeaway: 'Keep individual positions small enough that a 5% stop-loss barely dents total equity.',
  },
];

const STORAGE_KEY = 'tradelab_completed_lessons';

const LearningCenter: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return ['paper-thesis'];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // Ignore storage errors
    }
  }, [completedIds]);

  const lesson = LESSONS[activeIndex];
  const isCompleted = completedIds.includes(lesson.id);

  const toggleCompleted = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="lab-page">
      <header className="lab-page-header">
        <div>
          <p className="metric-label">Curriculum</p>
          <h1 className="lab-page-title mt-1">Learn before you trade</h1>
          <p className="lab-page-subtitle">
            Short modules explaining the exact rules used in your Trade Journal autopsies
          </p>
        </div>
        <div className="text-left sm:text-right font-mono tabular-nums">
          <p className="text-xl font-medium text-main">
            {completedIds.length} / {LESSONS.length}
          </p>
          <p className="text-xs font-sans text-muted">Modules completed</p>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-6">
        <aside className="lab-surface overflow-hidden self-start" aria-label="Lessons">
          <div className="lab-surface-header bg-surface-raised">
            <span className="font-medium text-sm text-main">Modules</span>
            <BookOpen className="w-4 h-4 text-muted" strokeWidth={1.5} />
          </div>
          <div className="p-2 space-y-1">
            {LESSONS.map((item, index) => {
              const done = completedIds.includes(item.id);
              const selected = activeIndex === index;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setActiveIndex(index)}
                  className={cn(
                    'w-full text-left px-3 py-2.5 rounded-lg transition-colors duration-150 flex items-start gap-2.5',
                    selected
                      ? 'bg-surface-raised text-main border border-border'
                      : 'border border-transparent text-secondary hover:bg-surface-raised hover:text-main'
                  )}
                >
                  <span className="mt-0.5 shrink-0">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-positive" strokeWidth={1.5} />
                    ) : (
                      <Circle className="w-4 h-4 text-muted" strokeWidth={1.5} />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium leading-snug">{item.title}</span>
                    <span className="block text-xs font-mono text-muted mt-1">
                      {item.tag} · {item.duration}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <article className="lab-surface p-6 sm:p-8 min-h-[420px] flex flex-col">
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono text-xs text-muted">
              Module {activeIndex + 1} of {LESSONS.length} · {lesson.tag}
            </span>
            <span className="font-mono text-xs text-muted">{lesson.duration} read</span>
          </div>

          <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-main mt-4">
            {lesson.title}
          </h2>

          <p className="text-base text-secondary leading-relaxed max-w-2xl mt-5">
            {lesson.body}
          </p>

          <div className="mt-8 p-4 rounded-lg bg-surface-raised border border-border max-w-2xl">
            <p className="metric-label">Key rule</p>
            <p className="text-sm text-main mt-1.5">{lesson.takeaway}</p>
          </div>

          <div className="mt-auto pt-8 border-t border-border flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-muted">
              <ShieldCheck className="w-4 h-4 text-positive" strokeWidth={1.5} />
              <span>Educational material only, not investment advice</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleCompleted(lesson.id)}
                className="btn-secondary"
              >
                {isCompleted ? 'Completed' : 'Mark complete'}
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setActiveIndex((activeIndex + 1) % LESSONS.length)}
              >
                <span>{activeIndex === LESSONS.length - 1 ? 'Start over' : 'Next module'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};

export default LearningCenter;
