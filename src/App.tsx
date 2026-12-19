import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppScreenState,
  AttemptRecord,
  CognitiveFilter,
  ExamLevel,
  GameSummary,
  HighScoreMap,
  LeaderboardEntry,
  MatchSubMode,
  MiniGameId,
  MockPartBreakdown,
  MockSkillBreakdown,
  QuestionBank,
  SidebarTabId,
  StudentProfile,
  StudentProgress,
} from './types/game';
import { DEFAULT_QUESTION_BANK } from './data/questionBank';
import {
  buildGameSummary,
  filterByLevelAndCognitive,
  getPoolCounts,
} from './game/engine';
import {
  getDisplayName,
  recordPersonalRecordEntry,
  renameUserLeaderboardEntries,
} from './game/profile';
import { mergeQuestionBanks } from './game/importer';
import {
  clearCustomBankStorage,
  loadAudioMuted,
  loadCustomBank,
  loadHighScores,
  loadLeaderboardEntries,
  loadStudentProfile,
  loadStudentProgress,
  recordSessionInProgress,
  saveAudioMuted,
  saveCustomBank,
  saveHighScores,
  saveLeaderboardEntries,
  saveStudentProfile,
  saveStudentProgress,
} from './game/storage';
import { playVictorySfx, stopSpeech } from './game/sound';
import { AppShell } from './components/AppShell';
import { LobbyScreen } from './components/LobbyScreen';
import { StudyCorner } from './components/StudyCorner';
import { StatsView } from './components/StatsView';
import { LeaderboardView } from './components/LeaderboardView';
import { ImportModal } from './components/ImportModal';
import { PauseModal } from './components/PauseModal';
import { SummaryScreen } from './components/SummaryScreen';
import { StudentNameModal } from './components/StudentNameModal';
import { BossBattleGame } from './components/games/BossBattleGame';
import { SpeedQuizGame } from './components/games/SpeedQuizGame';
import { FastMatchGame } from './components/games/FastMatchGame';
import { SentenceScrambleGame } from './components/games/SentenceScrambleGame';
import { MockExamGame } from './components/games/MockExamGame';
import { SurvivalGame } from './components/games/SurvivalGame';

const MODE_TITLES: Record<MiniGameId, string> = {
  bossBattle: 'Đấu trí với Boss',
  speedQuiz: 'Đố vui tốc độ',
  fastMatch: 'Nối cặp nhanh',
  scramble: 'Xếp câu tốc độ',
  mockExam: 'Thi thử chuẩn cấu trúc',
  survival: 'Thử thách sinh tồn',
};

const ALL_MODES: MiniGameId[] = [
  'bossBattle',
  'speedQuiz',
  'fastMatch',
  'scramble',
  'mockExam',
  'survival',
];

export default function App() {
  const [screen, setScreen] = useState<AppScreenState>('title');
  const [level, setLevel] = useState<ExamLevel>('A1');
  const [cognitiveFilter, setCognitiveFilter] = useState<CognitiveFilter>('ALL');
  const [matchSubMode, setMatchSubMode] = useState<MatchSubMode>('signs');
  const [activeMode, setActiveMode] = useState<MiniGameId>('bossBattle');
  const [sessionId, setSessionId] = useState(1);

  const [arenaSearchQuery, setArenaSearchQuery] = useState('');
  const [studyInitialQuery, setStudyInitialQuery] = useState('');

  const [customBank, setCustomBank] = useState<QuestionBank>(() => loadCustomBank());
  const [highScores, setHighScores] = useState<HighScoreMap>(() => loadHighScores());
  const [studentProgress, setStudentProgress] = useState<StudentProgress>(() =>
    loadStudentProgress()
  );
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() =>
    loadStudentProfile()
  );
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboardEntries()
  );
  const [nameModalMode, setNameModalMode] = useState<'onboarding' | 'edit' | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return null;
    const saved = loadStudentProfile();
    return saved.onboardingDone ? null : 'onboarding';
  });

  const [muted, setMuted] = useState<boolean>(() => loadAudioMuted());
  const [importOpen, setImportOpen] = useState(false);
  const [summary, setSummary] = useState<GameSummary | null>(null);

  const fullBank = useMemo(
    () => mergeQuestionBanks(DEFAULT_QUESTION_BANK, customBank),
    [customBank]
  );

  const customQuestionCount =
    customBank.mcq.length +
    customBank.signs.length +
    customBank.communication.length +
    customBank.scramble.length;

  const levelTotals = useMemo(() => {
    const countLevel = (lvl: ExamLevel) =>
      fullBank.mcq.filter((q) => q.level === lvl).length +
      fullBank.signs.filter((q) => q.level === lvl).length +
      fullBank.communication.filter((q) => q.level === lvl).length +
      fullBank.scramble.filter((q) => q.level === lvl).length;

    const a1 = countLevel('A1');
    const a2 = countLevel('A2');
    return {
      A1: a1,
      A2: a2,
      all: a1 + a2,
    };
  }, [fullBank]);

  const poolCounts = useMemo(
    () => getPoolCounts(fullBank, level, cognitiveFilter),
    [fullBank, level, cognitiveFilter]
  );

  const filteredMcq = useMemo(
    () => filterByLevelAndCognitive(fullBank.mcq, level, cognitiveFilter),
    [fullBank.mcq, level, cognitiveFilter]
  );
  const filteredSigns = useMemo(
    () => filterByLevelAndCognitive(fullBank.signs, level, cognitiveFilter),
    [fullBank.signs, level, cognitiveFilter]
  );
  const filteredComm = useMemo(
    () => filterByLevelAndCognitive(fullBank.communication, level, cognitiveFilter),
    [fullBank.communication, level, cognitiveFilter]
  );
  const filteredScramble = useMemo(
    () => filterByLevelAndCognitive(fullBank.scramble, level, cognitiveFilter),
    [fullBank.scramble, level, cognitiveFilter]
  );

  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lvl = params.get('level');
    if (lvl === 'A1' || lvl === 'A2') setLevel(lvl);

    const view = params.get('view');
    if (view === 'study') {
      setScreen('study');
      return;
    }
    if (view === 'stats') {
      setScreen('stats');
      return;
    }
    if (view === 'leaderboard') {
      setScreen('leaderboard');
      return;
    }

    if (params.get('autostart') === '1') {
      const m = params.get('mode') as MiniGameId | null;
      if (m && ALL_MODES.includes(m)) {
        setActiveMode(m);
      }
      setScreen('playing');
    }
  }, []);

  const handleConfirmStudentName = useCallback((normalizedName: string) => {
    const nextProfile: StudentProfile = {
      name: normalizedName,
      isGuest: false,
      onboardingDone: true,
    };
    setStudentProfile(nextProfile);
    saveStudentProfile(nextProfile);
    setLeaderboardEntries((prev) => {
      const updated = renameUserLeaderboardEntries(prev, normalizedName);
      saveLeaderboardEntries(updated);
      return updated;
    });
    setNameModalMode(null);
  }, []);

  const handleSkipAsGuest = useCallback(() => {
    const nextProfile: StudentProfile = {
      name: '',
      isGuest: true,
      onboardingDone: true,
    };
    setStudentProfile(nextProfile);
    saveStudentProfile(nextProfile);
    setLeaderboardEntries((prev) => {
      const updated = renameUserLeaderboardEntries(prev, 'Khách');
      saveLeaderboardEntries(updated);
      return updated;
    });
    setNameModalMode(null);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      saveAudioMuted(next);
      if (next) stopSpeech();
      return next;
    });
  }, []);

  const handleStartMode = useCallback((mode: MiniGameId, subMode?: MatchSubMode) => {
    stopSpeech();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActiveMode(mode);
    if (subMode) setMatchSubMode(subMode);
    setSummary(null);
    setSessionId((prev) => prev + 1);
    setScreen('playing');
  }, []);

  const handleSwitchMatchSubMode = useCallback((nextSub: MatchSubMode) => {
    stopSpeech();
    setMatchSubMode(nextSub);
    setSessionId((prev) => prev + 1);
  }, []);

  const handleFinishGame = useCallback(
    (result: {
      score: number;
      bestCombo: number;
      attempts: AttemptRecord[];
      durationSec: number;
      completedReason: 'finished' | 'lives' | 'timeout';
      examScore10?: number;
      examPassed?: boolean;
      partBreakdown?: MockPartBreakdown[];
      skillBreakdown?: MockSkillBreakdown[];
    }) => {
      const { summary: built, updatedHighScores } = buildGameSummary({
        mode: activeMode,
        subMode: activeMode === 'fastMatch' ? matchSubMode : undefined,
        level,
        cognitiveFilter,
        score: result.score,
        bestCombo: result.bestCombo,
        attempts: result.attempts,
        durationSec: result.durationSec,
        completedReason: result.completedReason,
        highScores,
        examScore10: result.examScore10,
        examPassed: result.examPassed,
        partBreakdown: result.partBreakdown,
        skillBreakdown: result.skillBreakdown,
      });

      setHighScores(updatedHighScores);
      saveHighScores(updatedHighScores);

      setStudentProgress((prev) => {
        const nextProgress = recordSessionInProgress(prev, built, result.attempts);
        saveStudentProgress(nextProgress);
        return nextProgress;
      });

      // Automatically record every completed run into local Personal Records
      const nowTs = Date.now();
      const entry: LeaderboardEntry = {
        id: `run-${activeMode}-${level}-${nowTs}-${Math.random().toString(36).slice(2, 6)}`,
        studentName: getDisplayName(studentProfile),
        mode: activeMode,
        level,
        score: built.score,
        examScore10: built.examScore10,
        accuracy: built.accuracy,
        durationSec: Math.max(1, Math.round(built.durationSec)),
        completedAt: nowTs,
        isCurrentUser: true,
      };
      setLeaderboardEntries((prev) => {
        const updated = recordPersonalRecordEntry(prev, entry);
        saveLeaderboardEntries(updated);
        return updated;
      });

      setSummary(built);
      setScreen('gameover');
      if (
        (result.examPassed !== undefined && result.examPassed) ||
        (result.examPassed === undefined &&
          result.completedReason === 'finished' &&
          built.accuracy >= 50)
      ) {
        playVictorySfx(muted);
      }
    },
    [activeMode, cognitiveFilter, highScores, level, matchSubMode, muted, studentProfile]
  );

  const handleReturnLobby = useCallback(() => {
    stopSpeech();
    setScreen('title');
  }, []);

  const handleOpenStudyWithSearch = useCallback((initialQuery = '') => {
    stopSpeech();
    setStudyInitialQuery(initialQuery);
    setScreen('study');
  }, []);

  const handleSelectSidebarTab = useCallback(
    (tab: SidebarTabId) => {
      stopSpeech();
      if (tab === 'arena') {
        setScreen('title');
      } else if (tab === 'study') {
        setStudyInitialQuery('');
        setScreen('study');
      } else if (tab === 'mockExam') {
        handleStartMode('mockExam');
      } else if (tab === 'stats') {
        setScreen('stats');
      } else if (tab === 'leaderboard') {
        setScreen('leaderboard');
      }
    },
    [handleStartMode]
  );

  const handleRestartCurrent = useCallback(() => {
    stopSpeech();
    setSummary(null);
    setSessionId((prev) => prev + 1);
    setScreen('playing');
  }, []);

  const handleImportSuccess = useCallback((added: QuestionBank) => {
    setCustomBank((prev) => {
      const next: QuestionBank = {
        mcq: [...added.mcq, ...prev.mcq],
        signs: [...added.signs, ...prev.signs],
        communication: [...added.communication, ...prev.communication],
        scramble: [...added.scramble, ...prev.scramble],
      };
      saveCustomBank(next);
      return next;
    });
  }, []);

  const handleClearCustom = useCallback(() => {
    const empty: QuestionBank = { mcq: [], signs: [], communication: [], scramble: [] };
    setCustomBank(empty);
    clearCustomBankStorage();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (nameModalMode !== null) {
        if (e.key === 'Escape' && nameModalMode === 'edit') {
          setNameModalMode(null);
        }
        return;
      }

      if (importOpen) {
        if (e.key === 'Escape') setImportOpen(false);
        return;
      }

      // Only toggle global mute with M outside active gameplay; during gameplay M reads pronunciation
      if (e.key.toLowerCase() === 'm' && screen !== 'playing') {
        handleToggleMute();
        return;
      }

      if (screen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        if (target && target.tagName === 'BUTTON') return;
        e.preventDefault();
        handleStartMode('bossBattle');
        return;
      }

      if (
        e.key === 'Escape' &&
        (screen === 'study' || screen === 'stats' || screen === 'leaderboard')
      ) {
        e.preventDefault();
        stopSpeech();
        setScreen('title');
        return;
      }

      if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && screen === 'playing') {
        e.preventDefault();
        stopSpeech();
        setScreen('paused');
      } else if ((e.key === 'Escape' || e.key.toLowerCase() === 'p') && screen === 'paused') {
        e.preventDefault();
        setScreen('playing');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartMode, handleToggleMute, importOpen, nameModalMode, screen]);

  const isPaused = screen === 'paused';
  const isShellScreen =
    screen === 'title' || screen === 'study' || screen === 'stats' || screen === 'leaderboard';

  const activeSidebarTab: SidebarTabId =
    screen === 'study'
      ? 'study'
      : screen === 'stats'
      ? 'stats'
      : screen === 'leaderboard'
      ? 'leaderboard'
      : 'arena';

  return (
    <>
      {isShellScreen && (
        <AppShell
          activeTab={activeSidebarTab}
          muted={muted}
          customQuestionCount={customQuestionCount}
          studentProfile={studentProfile}
          onSelectTab={handleSelectSidebarTab}
          onOpenImport={() => setImportOpen(true)}
          onOpenEditName={() => setNameModalMode('edit')}
          onToggleMute={handleToggleMute}
        >
          {screen === 'title' && (
            <LobbyScreen
              bank={fullBank}
              level={level}
              cognitiveFilter={cognitiveFilter}
              matchSubMode={matchSubMode}
              searchQuery={arenaSearchQuery}
              highScores={highScores}
              progress={studentProgress}
              studentProfile={studentProfile}
              poolCounts={poolCounts}
              levelTotals={levelTotals}
              onChangeLevel={setLevel}
              onChangeCognitive={setCognitiveFilter}
              onChangeMatchSubMode={handleSwitchMatchSubMode}
              onChangeSearchQuery={setArenaSearchQuery}
              onOpenStudyWithSearch={handleOpenStudyWithSearch}
              onStartMode={handleStartMode}
            />
          )}

          {screen === 'study' && (
            <StudyCorner
              bank={fullBank}
              level={level}
              initialSearchQuery={studyInitialQuery}
              onChangeLevel={setLevel}
              onReturnLobby={handleReturnLobby}
            />
          )}

          {screen === 'stats' && (
            <StatsView
              progress={studentProgress}
              highScores={highScores}
              studentProfile={studentProfile}
              levelTotals={levelTotals}
              onStartMode={(mode) => handleStartMode(mode)}
              onOpenStudy={() => handleOpenStudyWithSearch('')}
            />
          )}

          {screen === 'leaderboard' && (
            <LeaderboardView
              studentProfile={studentProfile}
              userEntries={leaderboardEntries}
              onStartMode={(mode) => handleStartMode(mode)}
              onReturnLobby={handleReturnLobby}
              onOpenEditName={() => setNameModalMode('edit')}
            />
          )}
        </AppShell>
      )}

      {(screen === 'playing' || screen === 'paused') && (
        <>
          {activeMode === 'bossBattle' && (
            <BossBattleGame
              key={`bossBattle-${sessionId}-${level}-${cognitiveFilter}`}
              questions={filteredMcq}
              level={level}
              cognitiveFilter={cognitiveFilter}
              studentName={getDisplayName(studentProfile)}
              paused={isPaused}
              muted={muted}
              onToggleMute={handleToggleMute}
              onPause={() => setScreen('paused')}
              onFinish={handleFinishGame}
            />
          )}

          {activeMode === 'speedQuiz' && (
            <SpeedQuizGame
              key={`speed-${sessionId}-${level}-${cognitiveFilter}`}
              questions={filteredMcq}
              level={level}
              cognitiveFilter={cognitiveFilter}
              paused={isPaused}
              muted={muted}
              onToggleMute={handleToggleMute}
              onPause={() => setScreen('paused')}
              onFinish={handleFinishGame}
            />
          )}

          {activeMode === 'fastMatch' && (
            <FastMatchGame
              key={`match-${sessionId}-${matchSubMode}-${level}-${cognitiveFilter}`}
              subMode={matchSubMode}
              signs={filteredSigns}
              communication={filteredComm}
              level={level}
              cognitiveFilter={cognitiveFilter}
              paused={isPaused}
              muted={muted}
              onToggleMute={handleToggleMute}
              onPause={() => setScreen('paused')}
              onSwitchSubMode={handleSwitchMatchSubMode}
              onFinish={handleFinishGame}
            />
          )}

          {activeMode === 'scramble' && (
            <SentenceScrambleGame
              key={`scramble-${sessionId}-${level}-${cognitiveFilter}`}
              questions={filteredScramble}
              level={level}
              cognitiveFilter={cognitiveFilter}
              paused={isPaused}
              muted={muted}
              onToggleMute={handleToggleMute}
              onPause={() => setScreen('paused')}
              onFinish={handleFinishGame}
            />
          )}

          {activeMode === 'mockExam' && (
            <MockExamGame
              key={`mockExam-${sessionId}-${level}`}
              bank={fullBank}
              level={level}
              paused={isPaused}
              muted={muted}
              onToggleMute={handleToggleMute}
              onPause={() => setScreen('paused')}
              onFinish={handleFinishGame}
            />
          )}

          {activeMode === 'survival' && (
            <SurvivalGame
              key={`survival-${sessionId}-${level}-${cognitiveFilter}`}
              bank={fullBank}
              level={level}
              cognitiveFilter={cognitiveFilter}
              paused={isPaused}
              muted={muted}
              onToggleMute={handleToggleMute}
              onPause={() => setScreen('paused')}
              onFinish={handleFinishGame}
            />
          )}

          <PauseModal
            open={isPaused}
            modeTitle={MODE_TITLES[activeMode]}
            onResume={() => setScreen('playing')}
            onRestart={handleRestartCurrent}
            onReturnLobby={handleReturnLobby}
          />
        </>
      )}

      {screen === 'gameover' && summary && (
        <SummaryScreen
          summary={summary}
          onPlayAgain={handleRestartCurrent}
          onReturnLobby={handleReturnLobby}
        />
      )}

      <ImportModal
        open={importOpen}
        customCount={customQuestionCount}
        onClose={() => setImportOpen(false)}
        onImportSuccess={handleImportSuccess}
        onClearCustom={handleClearCustom}
      />

      <StudentNameModal
        open={nameModalMode !== null}
        mode={nameModalMode ?? 'onboarding'}
        initialName={studentProfile.isGuest ? '' : studentProfile.name}
        onConfirmName={handleConfirmStudentName}
        onSkipAsGuest={handleSkipAsGuest}
        onClose={() => setNameModalMode(null)}
      />
    </>
  );
}
