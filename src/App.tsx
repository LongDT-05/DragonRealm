import { Component, useEffect, useState, type ReactNode } from 'react';
import { SAVE_STORAGE_KEY, useGame } from './store/gameStore';
import { HUD } from './ui/HUD';
import { IslandCanvas } from './renderer/IslandCanvas';
import { AlchemyModal } from './ui/AlchemyModal';
import { EventSanctumModal } from './ui/EventSanctumModal';
import { ChronicleModal } from './ui/ChronicleModal';
import { Arena360Canvas } from './renderer/Arena360Canvas';

interface BoundaryState { error: Error | null }

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="h-full w-full flex items-center justify-center bg-[#1c2a3a] p-4">
          <div className="notebook max-w-lg w-full p-5 text-center space-y-3">
            <h1 className="font-display text-2xl font-extrabold text-red-700">Đã xảy ra lỗi khởi chạy</h1>
            <pre className="text-left text-xs bg-white/70 border border-leather/40 rounded-lg p-3 overflow-auto max-h-48 text-red-900">
              {this.state.error.message}
            </pre>
            <div className="flex gap-2 justify-center">
              <button className="btn-ink" onClick={() => window.location.reload()}>Tải lại trang</button>
              <button
                className="btn-ink"
                onClick={() => {
                  try { localStorage.removeItem(SAVE_STORAGE_KEY); } catch { /* bỏ qua */ }
                  window.location.reload();
                }}
              >
                Reset Save & Tải lại
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function GameShell() {
  const hydrated = useGame((s) => s.hydrated);
  const mode = useGame((s) => s.mode);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<'alchemy' | 'sanctum' | 'chronicle' | null>(null);
  const [modalClosing, setModalClosing] = useState(false);

  // Chuyển cảnh mở/đóng mượt mà (scale-in + fade-in 200ms) cho các cửa sổ Modal
  useEffect(() => {
    const isModalMode = mode === 'alchemy' || mode === 'sanctum' || mode === 'chronicle';
    if (isModalMode) {
      setModalClosing(false);
      setActiveModal(mode);
      return;
    }
    if (activeModal) {
      setModalClosing(true);
      const id = setTimeout(() => {
        setActiveModal(null);
        setModalClosing(false);
      }, 180);
      return () => clearTimeout(id);
    }
  }, [mode, activeModal]);

  // Đảm bảo trạng thái loading luôn tắt sau khi store khởi tạo xong
  useEffect(() => {
    if (!hydrated) {
      useGame.setState({ hydrated: true });
    }
  }, [hydrated]);

  // Bắt lỗi runtime toàn cục để không bao giờ treo im lặng
  useEffect(() => {
    const onError = (e: ErrorEvent) => setRuntimeError(e.message || 'Lỗi runtime không xác định');
    const onRejection = (e: PromiseRejectionEvent) => {
      const msg = e.reason instanceof Error ? e.reason.message : String(e.reason ?? 'Lỗi bất đồng bộ');
      setRuntimeError(msg);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      const st = useGame.getState();
      const m = st.mode;
      if (m === 'island' || m === 'alchemy' || m === 'sanctum' || m === 'chronicle') {
        if (st.dragons.filter((d) => ['hac_de_huyen_thuy_long', 'thanh_de_moc_linh_long', 'xich_de_viem_hoang_long', 'hoang_de_con_luan_long', 'bach_de_kim_hoang_long'].includes(d.speciesId)).length === 5) {
          st.cycleCosmicWeather();
        } else {
          st.cycleWeather();
        }
      }
    }, 90000);
    return () => clearInterval(id);
  }, []);

  const ready = hydrated || useGame.persist.hasHydrated();
  if (!ready) {
    return (
      <div className="h-full flex items-center justify-center text-white font-display text-2xl">
        Đang mở Sổ Tay Thần Thoại…
      </div>
    );
  }

  const onIsland = mode === 'island' || mode === 'alchemy' || mode === 'sanctum' || mode === 'chronicle';
  return (
    <div className="relative h-full w-full overflow-hidden">
      {onIsland && <IslandCanvas />}
      {activeModal && (
        <div
          key={activeModal}
          className={`absolute inset-0 z-30 backdrop-blur-[3px] ${modalClosing ? 'modal-wrap-exit' : 'modal-wrap-enter'}`}
        >
          {activeModal === 'alchemy' && <AlchemyModal />}
          {activeModal === 'sanctum' && <EventSanctumModal />}
          {activeModal === 'chronicle' && <ChronicleModal />}
        </div>
      )}
      {mode === 'pve' && <Arena360Canvas key="pve" mode="pve" />}
      {mode === 'pvp' && <Arena360Canvas key="pvp" mode="pvp" />}
      <HUD />

      {runtimeError && (
        <div className="notebook absolute bottom-3 left-1/2 -translate-x-1/2 z-50 max-w-lg px-4 py-2 text-xs text-red-800 flex items-center gap-3">
          <span><b>Lỗi runtime:</b> {runtimeError}</span>
          <button className="btn-ink !px-2 !py-0.5 text-xs shrink-0" onClick={() => setRuntimeError(null)}>Đóng</button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <GameShell />
    </AppErrorBoundary>
  );
}
