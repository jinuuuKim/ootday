import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { getPersistState, isStandalone, type PersistState } from '@/app/pwa';
import { exportBackup, getLastExportAt, saveBackupFile } from '@/features/backup/exportBackup';
import { importBackup } from '@/features/backup/importBackup';
import { useItemStore } from '@/features/items/itemStore';
import { LICENSE_NAME, SOURCE_CODE_URL } from '@/shared/lib/appInfo';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { PageHeader } from '@/shared/ui/PageHeader';

type BackupTask =
  | { kind: 'idle' }
  | { kind: 'exporting'; done: number; total: number }
  | { kind: 'importing'; images: number }
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string };

const BACKUP_REMINDER_DAYS = 14;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="glass space-y-3 rounded-3xl p-5">
      <h2 className="text-base font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)}GB`;
}

function daysSince(date: Date): number {
  return Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000));
}

function useStorageEstimate(refreshKey: number) {
  const [estimate, setEstimate] = useState<{ usage: number; quota: number }>();
  useEffect(() => {
    let isCancelled = false;
    const load = async () => {
      if (!navigator.storage?.estimate) return;
      const result = await navigator.storage.estimate();
      if (!isCancelled) setEstimate({ usage: result.usage ?? 0, quota: result.quota ?? 0 });
    };
    void load();
    return () => {
      isCancelled = true;
    };
  }, [refreshKey]);
  return estimate;
}

function usePersistState(): PersistState | undefined {
  const [state, setState] = useState<PersistState>();
  useEffect(() => {
    let isCancelled = false;
    const load = async () => {
      const result = await getPersistState();
      if (!isCancelled) setState(result);
    };
    void load();
    return () => {
      isCancelled = true;
    };
  }, []);
  return state;
}

const PERSIST_TEXT: Record<PersistState, string> = {
  persisted: '영구 보존 — 저장공간이 부족해도 브라우저가 지우지 않습니다.',
  'best-effort':
    '임시 보존 — 저장공간이 부족하면 브라우저가 지울 수 있어요. 홈 화면에 추가하고 백업을 자주 해두세요.',
  unsupported: '이 브라우저는 보존 상태를 알려주지 않아요. 백업을 자주 해두세요.',
};

export function SettingsPage() {
  const itemCount = useItemStore((state) => state.items.length);
  const reloadItems = useItemStore((state) => state.load);
  const [task, setTask] = useState<BackupTask>({ kind: 'idle' });
  const [lastExportAt, setLastExportAt] = useState(getLastExportAt);
  const [pendingImport, setPendingImport] = useState<File>();
  const [refreshKey, setRefreshKey] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const estimate = useStorageEstimate(refreshKey);
  const persistState = usePersistState();

  const isBusy = task.kind === 'exporting' || task.kind === 'importing';

  const handleExport = async () => {
    setTask({ kind: 'exporting', done: 0, total: 0 });
    try {
      const file = await exportBackup((progress) => setTask({ kind: 'exporting', ...progress }));
      const isSaved = await saveBackupFile(file);
      setLastExportAt(getLastExportAt());
      setTask(
        isSaved
          ? { kind: 'success', message: `백업 파일을 만들었습니다 (${formatBytes(file.size)}).` }
          : { kind: 'idle' },
      );
    } catch (error) {
      setTask({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  };

  const handleImport = async (file: File) => {
    setPendingImport(undefined);
    setTask({ kind: 'importing', images: 0 });
    try {
      const result = await importBackup(file, (progress) =>
        setTask({ kind: 'importing', ...progress }),
      );
      await reloadItems();
      setRefreshKey((key) => key + 1);
      setTask({
        kind: 'success',
        message: `옷 ${result.items}벌, 사진 ${result.images}장을 복원했습니다.`,
      });
    } catch (error) {
      setTask({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) setPendingImport(file);
  };

  const needsBackup =
    itemCount > 0 && (!lastExportAt || daysSince(lastExportAt) >= BACKUP_REMINDER_DAYS);

  return (
    <div className="pb-24">
      <PageHeader title="설정" />
      <div className="mx-auto max-w-md space-y-4 p-4">
        <Section title="백업">
          <p className="text-sm text-ink-muted">
            옷 정보와 사진은 이 기기에만 저장됩니다. 아이폰은 저장공간이 부족하면 앱 데이터를 지울
            수 있으니 주기적으로 백업 파일을 만들어 두세요.
          </p>
          <p className={`text-sm ${needsBackup ? 'text-warning' : 'text-ink-subtle'}`}>
            {lastExportAt
              ? `마지막 백업: ${lastExportAt.toLocaleDateString('ko-KR')} (${daysSince(lastExportAt)}일 전)`
              : '아직 백업한 적이 없습니다.'}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="primary" disabled={isBusy} onClick={() => void handleExport()}>
              내보내기
            </Button>
            <Button disabled={isBusy} onClick={() => fileInputRef.current?.click()}>
              가져오기
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={handleFileChange}
          />

          {task.kind === 'exporting' && (
            <p className="text-sm text-ink-muted">
              백업 파일 만드는 중… 사진 {task.done}/{task.total}
            </p>
          )}
          {task.kind === 'importing' && (
            <p className="text-sm text-ink-muted">복원 중… 사진 {task.images}장</p>
          )}
          {task.kind === 'success' && <p className="text-sm text-success">{task.message}</p>}
          {task.kind === 'error' && (
            <p className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{task.message}</p>
          )}
        </Section>

        <Section title="저장공간">
          <p className="text-sm text-ink-muted">옷 {itemCount}벌</p>
          {estimate && (
            <p className="text-sm text-ink-muted">
              사용 중 {formatBytes(estimate.usage)} / 사용 가능 {formatBytes(estimate.quota)}
            </p>
          )}
          {persistState && (
            <p
              className={`text-sm ${persistState === 'persisted' ? 'text-success' : 'text-warning'}`}
            >
              {PERSIST_TEXT[persistState]}
            </p>
          )}
          <p className="text-xs text-ink-subtle">
            {isStandalone() ? '홈 화면 앱으로 실행 중' : '브라우저에서 실행 중'}
          </p>
        </Section>

        <Section title="정보">
          <p className="text-sm text-ink-muted">
            OOTDay는 {LICENSE_NAME} 라이선스의 오픈소스입니다.{' '}
            <a
              href={SOURCE_CODE_URL}
              target="_blank"
              rel="noreferrer"
              className="text-accent underline"
            >
              소스 코드
            </a>
          </p>
          <p className="text-xs text-ink-subtle">
            배경 제거: @imgly/background-removal (AGPL-3.0). AI 모델은 처음 쓸 때 IMG.LY 서버에서
            받으며, 사진은 기기 밖으로 전송되지 않습니다.
          </p>
          <p className="text-xs text-ink-subtle">글꼴: Pretendard (SIL Open Font License 1.1).</p>
        </Section>
      </div>

      <ConfirmDialog
        isOpen={pendingImport !== undefined}
        title="백업을 불러올까요?"
        message="백업에 있는 옷은 같은 항목을 덮어씁니다. 이 기기에만 있는 옷은 그대로 남습니다."
        confirmLabel="불러오기"
        onCancel={() => setPendingImport(undefined)}
        onConfirm={() => {
          if (pendingImport) void handleImport(pendingImport);
        }}
      />
    </div>
  );
}
