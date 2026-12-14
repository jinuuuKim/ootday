// TODO(M1): 탭 네비게이션(옷장 / 룩북 / 설정)으로 교체
export function App() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6">
      <h1 className="text-3xl font-bold tracking-tight">OOTDay</h1>
      <p className="text-ink-muted">개인 옷장 · 3D 마네킹 피팅</p>
      <span className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-on-accent">
        M0 셋업 완료
      </span>
    </main>
  );
}
