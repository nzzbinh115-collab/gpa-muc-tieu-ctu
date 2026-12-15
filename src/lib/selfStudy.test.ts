import { describe, expect, it } from 'vitest';
import {
  cycleStudyStatus,
  DEFAULT_SELF_STUDY_TOPICS,
  getDocCacheKey,
  getTopicProgress,
} from './selfStudy';

describe('Self-Study Corner helpers', () => {
  it('cycles status cleanly todo -> doing -> done -> todo', () => {
    expect(cycleStudyStatus('todo')).toBe('doing');
    expect(cycleStudyStatus('doing')).toBe('done');
    expect(cycleStudyStatus('done')).toBe('todo');
  });

  it('ships all 5 physics self-study topics with MIT & Cambridge items', () => {
    expect(DEFAULT_SELF_STUDY_TOPICS).toHaveLength(5);
    const totalItems = DEFAULT_SELF_STUDY_TOPICS.reduce(
      (sum, t) => sum + getTopicProgress(t).total,
      0
    );
    expect(totalItems).toBe(62);
  });

  it('generates safe deterministic PDF cache filenames', () => {
    expect(getDocCacheKey('tn088e-mit-ps01', 'problem')).toBe(
      'tn088e-mit-ps01-problem.pdf'
    );
    expect(getDocCacheKey('a/b:c', 'solution')).toBe('a_b_c-solution.pdf');
  });
});
