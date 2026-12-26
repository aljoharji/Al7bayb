import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getGamePlugin,
  QUICK_REACTIONS,
  type GameEngineEvent,
  type JackarooAction,
  type JackarooState,
  type PlayerProfile,
  type QuickReaction,
  type RoomSnapshot,
  type SanitizedJackarooState,
  type ThemeId,
} from '@al7bayb/shared';
import { useI18n } from './i18n';
import { getSocket } from './lib/socket';
import { soundEngine } from './lib/sound';
import {
  loadPlayerProfile,
  loadStoredTheme,
  recordLifetimeMatch,
  savePlayerProfile,
  saveStoredTheme,
} from './lib/storage';
import { Navbar } from './components/Navbar';
import { ProfileModal } from './components/ProfileModal';
import { HomePage, type LocalGameConfig } from './pages/HomePage';
import { LobbyPage } from './pages/LobbyPage';
import { getGameComponent } from './games/registry';

interface ToastState {
  text: string;
  isError?: boolean;
}

interface ActiveLocalSession {
  config: LocalGameConfig;
  rawState: unknown;
  history: unknown[];
  revealedForTurnKey: string | null;
  handoffDelayActive: boolean;
  reactions: QuickReaction[];
  turnDeadline: number | null;
}

export const App: React.FC = () => {
  const { loc, lang } = useI18n();
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [pendingActionAfterProfile, setPendingActionAfterProfile] = useState<(() => void) | null>(null);

  const [theme, setTheme] = useState<ThemeId>(() => loadStoredTheme());
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [toast, setToast] = useState<ToastState | null>(null);

  const [onlineRoom, setOnlineRoom] = useState<RoomSnapshot | null>(null);
  const [onlineReactions, setOnlineReactions] = useState<QuickReaction[]>([]);
  const [localSession, setLocalSession] = useState<ActiveLocalSession | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRecordedRoomFinishRef = useRef<string | null>(null);
  const activeRoomCodeRef = useRef<string | null>(null);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Apply calm theme to root HTML element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveStoredTheme(theme);
  }, [theme]);

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  };

  // Play subtle audio cues for game events
  const playEventsSound = useCallback((events: GameEngineEvent[]) => {
    for (const ev of events) {
      if (ev.type === 'win') {
        soundEngine.play('win');
        return;
      }
      if (ev.type === 'eat') {
        soundEngine.play('eat');
        return;
      }
      if (ev.type === 'burn' || ev.type === 'force_burn') {
        soundEngine.play('burn');
        return;
      }
      if (ev.type === 'safe') {
        soundEngine.play('safe');
        return;
      }
      if (ev.type === 'move' || ev.type === 'spawn' || ev.type === 'swap') {
        soundEngine.play('marble');
        return;
      }
      if (ev.type === 'deal' || ev.type === 'exchange') {
        soundEngine.play('card');
        return;
      }
    }
  }, []);

  // Ensure user has picked a display name before joining/creating online room
  const ensureNamedProfile = useCallback(
    (onReady: (p: PlayerProfile) => void) => {
      if (profile.name.trim()) {
        onReady(profile);
        return;
      }
      setPendingActionAfterProfile(() => () => {
        const latest = loadPlayerProfile();
        if (latest.name.trim()) onReady(latest);
      });
      setProfileModalOpen(true);
    },
    [profile]
  );

  // Socket.IO realtime listeners + automatic room rejoin on reconnect
  useEffect(() => {
    const socket = getSocket();

    const onRoomState = (snapshot: RoomSnapshot) => {
      setOnlineRoom(snapshot);
      activeRoomCodeRef.current = snapshot.code;
      const url = new URL(window.location.href);
      if (url.searchParams.get('room') !== snapshot.code) {
        url.searchParams.set('room', snapshot.code);
        window.history.replaceState({}, '', url.toString());
      }

      // Record browser lifetime stats once when an online match finishes
      if (snapshot.status === 'finished' && snapshot.gameState) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const gs = snapshot.gameState as any;
        const roundOrTurn = gs.roundNumber ?? gs.turnCount ?? 0;
        const discardLen = Array.isArray(gs.discardPile) ? gs.discardPile.length : 0;
        const finishKey = `${snapshot.code}_${roundOrTurn}_${discardLen}`;
        if (lastRecordedRoomFinishRef.current !== finishKey) {
          lastRecordedRoomFinishRef.current = finishKey;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const me = Array.isArray(gs.players) ? gs.players.find((p: any) => p.id === profile.id) : null;
          const winners: string[] = Array.isArray(gs.winnerPlayerIds) ? gs.winnerPlayerIds : [];
          if (me) {
            recordLifetimeMatch(winners.includes(profile.id), me.kills ?? me.attacksPlayed ?? 0);
          }
        }
      }
    };

    const onGameEvents = (events: GameEngineEvent[]) => {
      playEventsSound(events);
    };

    const onReaction = (rx: QuickReaction) => {
      soundEngine.play('reaction');
      setOnlineReactions((prev) => [...prev.slice(-6), rx]);
      setTimeout(() => {
        setOnlineReactions((prev) => prev.filter((item) => item.id !== rx.id));
      }, 3600);
    };

    const onConnect = () => {
      if (activeRoomCodeRef.current && profile.name.trim()) {
        socket.emit('room:join', {
          code: activeRoomCodeRef.current,
          playerId: profile.id,
          name: profile.name,
          avatar: profile.avatar,
        });
      }
    };

    socket.on('room:state', onRoomState);
    socket.on('game:events', onGameEvents);
    socket.on('room:reaction', onReaction);
    socket.on('connect', onConnect);

    return () => {
      socket.off('room:state', onRoomState);
      socket.off('game:events', onGameEvents);
      socket.off('room:reaction', onReaction);
      socket.off('connect', onConnect);
    };
  }, [profile.id, profile.name, profile.avatar, playEventsSound]);

  // Auto-join room from invite URL (?room=CODE)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room');
    if (inviteCode && !onlineRoom && !localSession) {
      ensureNamedProfile((p) => {
        const socket = getSocket();
        socket.emit(
          'room:join',
          { code: inviteCode, playerId: p.id, name: p.name, avatar: p.avatar },
          (res: { ok: boolean; error?: { ar: string; en: string } }) => {
            if (!res.ok && res.error) {
              showToast(loc(res.error), true);
            }
          }
        );
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateOnlineRoom = (gameId: string) => {
    ensureNamedProfile((p) => {
      const socket = getSocket();
      socket.emit(
        'room:create',
        { playerId: p.id, name: p.name, avatar: p.avatar, gameId },
        (res: { ok: boolean; code?: string; error?: { ar: string; en: string } }) => {
          if (!res.ok && res.error) {
            showToast(loc(res.error), true);
          }
        }
      );
    });
  };

  const handleJoinRoomByCode = (code: string) => {
    ensureNamedProfile((p) => {
      const socket = getSocket();
      socket.emit(
        'room:join',
        { code, playerId: p.id, name: p.name, avatar: p.avatar },
        (res: { ok: boolean; error?: { ar: string; en: string } }) => {
          if (!res.ok && res.error) {
            showToast(loc(res.error), true);
          }
        }
      );
    });
  };

  const handleLeaveOnlineRoom = () => {
    const socket = getSocket();
    socket.emit('room:leave');
    activeRoomCodeRef.current = null;
    setOnlineRoom(null);
    setOnlineReactions([]);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  };

  const computeLocalDeadline = useCallback((config: LocalGameConfig, rawState: unknown): number | null => {
    const plugin = getGamePlugin(config.gameId);
    if (!plugin) return null;
    if ((rawState as { phase?: string })?.phase === 'finished') return null;
    const secs = plugin.getTurnTimerSeconds(config.rules);
    return secs > 0 ? Date.now() + secs * 1000 : null;
  }, []);

  const handleLaunchLocalGame = (config: LocalGameConfig) => {
    const plugin = getGamePlugin(config.gameId);
    if (!plugin) return;
    const rawState = plugin.createInitialState({
      modeId: config.modeId,
      rules: config.rules,
      players: config.players,
    });

    soundEngine.play('card');
    setLocalSession({
      config,
      rawState,
      history: [],
      revealedForTurnKey: config.useHandoffPrivacy ? null : 'open',
      handoffDelayActive: false,
      reactions: [],
      turnDeadline: computeLocalDeadline(config, rawState),
    });
  };

  // Local turn timer auto-timeout
  useEffect(() => {
    if (!localSession || !localSession.turnDeadline) return;
    const plugin = getGamePlugin(localSession.config.gameId);
    if (!plugin || !plugin.onTurnTimeout) return;
    if ((localSession.rawState as { phase?: string })?.phase === 'finished') return;

    const delay = Math.max(50, localSession.turnDeadline - Date.now());
    const timer = setTimeout(() => {
      setLocalSession((prev) => {
        if (!prev || !plugin.onTurnTimeout) return prev;
        if ((prev.rawState as { phase?: string })?.phase === 'finished') return prev;
        const out = plugin.onTurnTimeout(prev.rawState);
        playEventsSound(out.events);
        return {
          ...prev,
          history: [...prev.history.slice(-14), prev.rawState],
          rawState: out.state,
          turnDeadline: computeLocalDeadline(prev.config, out.state),
        };
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [localSession?.turnDeadline, localSession?.rawState, computeLocalDeadline, playEventsSound]);

  // Determine active local viewer player using the game plugin (with Jackaroo exchange/forced_burn support)
  const getLocalActivePlayer = (session: ActiveLocalSession) => {
    const plugin = getGamePlugin(session.config.gameId);
    const activeId = plugin?.getCurrentTurnPlayerId(session.rawState);
    if (activeId) {
      const found = session.config.players.find((p) => p.id === activeId);
      if (found) return found;
    }
    if (session.config.gameId === 'jackaroo') {
      const st = session.rawState as JackarooState;
      if (st.phase === 'exchange') {
        return st.players.find((p) => p.exchangeCardId === null) ?? st.players[0];
      }
      const seat = st.phase === 'forced_burn' ? (st.forcedBurnTargetSeat ?? st.currentTurnSeat) : st.currentTurnSeat;
      return st.players[seat] ?? st.players[0];
    }
    return session.config.players[0];
  };

  const handleLocalAction = (action: unknown) => {
    if (!localSession) return;
    const plugin = getGamePlugin(localSession.config.gameId);
    if (!plugin) return;

    const activePlayer = getLocalActivePlayer(localSession);
    const explicitPlayerId =
      action && typeof action === 'object' && 'playerId' in action && typeof (action as { playerId?: unknown }).playerId === 'string'
        ? (action as { playerId: string }).playerId
        : null;
    const actorId = explicitPlayerId ?? activePlayer.id;
    const res = plugin.applyAction(localSession.rawState, actorId, action);
    if (res.error) {
      showToast(loc(res.error), true);
      return;
    }
    playEventsSound(res.events);
    const isMatchDone = plugin.getMatchSummary(res.state) !== null;
    const useDelay = localSession.config.useHandoffPrivacy && !isMatchDone;
    setLocalSession((prev) =>
      prev
        ? {
            ...prev,
            history: [...prev.history.slice(-14), prev.rawState],
            rawState: res.state,
            handoffDelayActive: useDelay,
            turnDeadline: computeLocalDeadline(prev.config, res.state),
          }
        : null
    );
    if (useDelay) {
      setTimeout(() => {
        setLocalSession((prev) => (prev ? { ...prev, handoffDelayActive: false } : null));
      }, 1100);
    }
  };

  const handleLocalUndo = () => {
    setLocalSession((prev) => {
      if (!prev || prev.history.length === 0) return prev;
      const nextHistory = [...prev.history];
      const previousState = nextHistory.pop()!;
      return {
        ...prev,
        rawState: previousState,
        history: nextHistory,
        turnDeadline: computeLocalDeadline(prev.config, previousState),
      };
    });
  };

  const handleLocalReaction = (reactionId: string) => {
    if (!localSession) return;
    const preset = QUICK_REACTIONS.find((r) => r.id === reactionId);
    if (!preset) return;
    const actor = getLocalActivePlayer(localSession);
    soundEngine.play('reaction');
    const rx: QuickReaction = {
      id: `lrx_${Date.now()}`,
      playerId: actor.id,
      playerName: actor.name,
      reactionId: preset.id,
      label: preset.label,
      emoji: preset.emoji,
      timestamp: Date.now(),
    };
    setLocalSession((prev) => (prev ? { ...prev, reactions: [...prev.reactions.slice(-5), rx] } : null));
    setTimeout(() => {
      setLocalSession((prev) =>
        prev ? { ...prev, reactions: prev.reactions.filter((x) => x.id !== rx.id) } : null
      );
    }, 3200);
  };

  const handleGoHome = () => {
    if (localSession) {
      setLocalSession(null);
      return;
    }
    if (onlineRoom) {
      handleLeaveOnlineRoom();
    }
  };

  const handleSaveProfile = (next: PlayerProfile) => {
    savePlayerProfile(next);
    setProfile(next);
    setProfileModalOpen(false);
    if (pendingActionAfterProfile) {
      const fn = pendingActionAfterProfile;
      setPendingActionAfterProfile(null);
      fn();
    }
  };

  // Render active view: Local Game | Online Game | Online Lobby | Home Hub
  const renderMainContent = () => {
    // 1. Local Same-Device Game
    if (localSession) {
      const plugin = getGamePlugin(localSession.config.gameId);
      const GameComp = getGameComponent(localSession.config.gameId);
      if (!plugin || !GameComp) return null;

      const activePlayer = getLocalActivePlayer(localSession);
      const sanitized = plugin.sanitizeStateForPlayer(localSession.rawState, activePlayer.id);
      const isFinished = plugin.getMatchSummary(localSession.rawState) !== null;

      let turnKey = `${activePlayer.id}`;
      if (localSession.config.gameId === 'jackaroo') {
        const jState = localSession.rawState as JackarooState;
        turnKey = `${jState.phase}_${activePlayer.id}_${jState.discardPile.length}_${jState.players.filter((p) => p.exchangeCardId !== null).length}`;
      } else {
        const rawObj = localSession.rawState as { phase?: string; discardPile?: unknown[]; turnCount?: number };
        turnKey = `${rawObj.phase ?? ''}_${activePlayer.id}_${rawObj.discardPile?.length ?? 0}_${rawObj.turnCount ?? 0}`;
      }
      const needsHandoff =
        localSession.config.gameId !== 'lines-and-boxes' &&
        localSession.config.gameId !== 'knight-chase' &&
        localSession.config.gameId !== 'quoridor' &&
        localSession.config.gameId !== 'paper-soccer' &&
        localSession.config.gameId !== 'beach-towels' &&
        localSession.config.gameId !== 'pengoloo' &&
        localSession.config.gameId !== 'spyfall' &&
        localSession.config.useHandoffPrivacy &&
        !localSession.handoffDelayActive &&
        !isFinished &&
        localSession.revealedForTurnKey !== turnKey;

      return (
        <GameComp
          mode="local"
          state={sanitized}
          viewerPlayerId={activePlayer.id}
          isHost={true}
          turnDeadline={localSession.turnDeadline}
          undoRequest={null}
          canUndo={localSession.history.length > 0 && localSession.config.rules.allowUndo !== false}
          chat={[]}
          reactions={localSession.reactions}
          showHandoff={
            needsHandoff
              ? {
                  playerName: activePlayer.name,
                  avatar: activePlayer.avatar,
                  onReveal: () =>
                    setLocalSession((prev) =>
                      prev ? { ...prev, revealedForTurnKey: turnKey } : null
                    ),
                }
              : null
          }
          onAction={handleLocalAction}
          onUndo={handleLocalUndo}
          onSendReaction={handleLocalReaction}
          onReturnToLobby={() => setLocalSession(null)}
          onPlayAgain={() => handleLaunchLocalGame(localSession.config)}
        />
      );
    }

    // 2. Online Active Game / Finished Game
    if (onlineRoom && (onlineRoom.status === 'playing' || onlineRoom.status === 'finished') && onlineRoom.gameState) {
      const GameComp = getGameComponent(onlineRoom.gameId);
      if (!GameComp) return null;
      const socket = getSocket();

      return (
        <GameComp
          mode="online"
          state={onlineRoom.gameState as SanitizedJackarooState}
          viewerPlayerId={profile.id}
          isHost={onlineRoom.hostId === profile.id}
          turnDeadline={onlineRoom.turnDeadline}
          undoRequest={onlineRoom.undoRequest}
          canUndo={onlineRoom.status === 'playing' && !onlineRoom.undoRequest}
          chat={onlineRoom.chat}
          reactions={onlineReactions}
          onAction={(action: unknown) => {
            socket.emit('game:action', action, (res: { ok: boolean; error?: { ar: string; en: string } }) => {
              if (!res.ok && res.error) showToast(loc(res.error), true);
            });
          }}
          onUndo={() => {
            socket.emit('room:undo_request', (res: { ok: boolean; error?: { ar: string; en: string } }) => {
              if (!res.ok && res.error) showToast(loc(res.error), true);
            });
          }}
          onRespondUndo={(approve: boolean) => socket.emit('room:undo_respond', { approve })}
          onSendReaction={(reactionId: string) => socket.emit('room:reaction', { reactionId })}
          onSendChat={(text: string) => socket.emit('room:chat', { text })}
          onReturnToLobby={() => {
            socket.emit('room:return_lobby', (res: { ok: boolean; error?: { ar: string; en: string } }) => {
              if (!res.ok && res.error) showToast(loc(res.error), true);
            });
          }}
          onPlayAgain={() => {
            socket.emit('room:start', (res: { ok: boolean; error?: { ar: string; en: string } }) => {
              if (!res.ok && res.error) showToast(loc(res.error), true);
            });
          }}
        />
      );
    }

    // 3. Online Lobby
    if (onlineRoom) {
      const socket = getSocket();
      return (
        <LobbyPage
          room={onlineRoom}
          myPlayerId={profile.id}
          onSelectSeat={(seatIndex) => {
            socket.emit('room:seat', { seatIndex }, (res: { ok: boolean; error?: { ar: string; en: string } }) => {
              if (!res.ok && res.error) showToast(loc(res.error), true);
            });
          }}
          onSelectColor={(color, targetPlayerId) => {
            socket.emit(
              'room:color',
              { color, targetPlayerId },
              (res: { ok: boolean; error?: { ar: string; en: string } }) => {
                if (!res.ok && res.error) showToast(loc(res.error), true);
              }
            );
          }}
          onUpdateConfig={(patch) => {
            socket.emit('room:config', patch, (res: { ok: boolean; error?: { ar: string; en: string } }) => {
              if (!res.ok && res.error) showToast(loc(res.error), true);
            });
          }}
          onStartGame={() => {
            socket.emit('room:start', (res: { ok: boolean; error?: { ar: string; en: string } }) => {
              if (!res.ok && res.error) showToast(loc(res.error), true);
            });
          }}
          onLeaveRoom={handleLeaveOnlineRoom}
          onNotify={(msg) => showToast(msg)}
        />
      );
    }

    // 4. Home Hub
    return (
      <HomePage
        onCreateOnlineRoom={handleCreateOnlineRoom}
        onJoinRoomByCode={handleJoinRoomByCode}
        onLaunchLocalGame={handleLaunchLocalGame}
        onNotify={(msg) => showToast(msg)}
      />
    );
  };

  return (
    <>
      <Navbar
        profile={profile}
        theme={theme}
        muted={muted}
        onChangeTheme={setTheme}
        onToggleMute={handleToggleMute}
        onOpenProfile={() => setProfileModalOpen(true)}
        onGoHome={handleGoHome}
      />

      {renderMainContent()}

      {profileModalOpen && (
        <ProfileModal
          profile={profile}
          requireName={Boolean(pendingActionAfterProfile)}
          onSave={handleSaveProfile}
          onClose={() => {
            setProfileModalOpen(false);
            setPendingActionAfterProfile(null);
          }}
        />
      )}

      {toast && (
        <div
          key={`${toast.text}_${lang}`}
          role="status"
          className={`toast-banner ${toast.isError ? 'error' : ''}`}
        >
          {toast.text}
        </div>
      )}
    </>
  );
};
