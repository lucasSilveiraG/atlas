import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Kbd } from '../../components/ui/Misc';
import { Modal } from '../../components/ui/Modal';
import { db, DATA_FORMAT_VERSION } from '../../database/db';
import { APP_ID, downloadBlob, exportFullBackup, importUniverseFile, restoreFullBackup } from '../../services/exportService';
import { requestPersistentStorage, storageEstimate } from '../../services/mediaService';
import { getSetting, setSetting } from '../../services/worldService';
import { confirmAction, errorToast, toast, useUI, type Motion } from '../../stores/uiStore';
import { formatBytes, formatDateTime } from '../../utils/text';

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="surface-card scroll-mt-6 p-5 sm:p-6">
      <h2 className="mb-4 font-display text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Choice<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-line bg-surface-2 p-1">
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)} className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${value === o.id ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const SHORTCUTS: [string[], string][] = [
  [['Ctrl', 'K'], 'Busca global'],
  [['/'], 'Busca global (fora de campos de texto)'],
  [['Ctrl', 'I'], 'Capturar ideia rápida'],
  [['Esc'], 'Fechar diálogo / cancelar ferramenta'],
  [['Ctrl', 'Z'], 'Desfazer (editor de mapas)'],
  [['Ctrl', 'Shift', 'Z'], 'Refazer (editor de mapas)'],
  [['V', 'H', 'M', 'S', 'T', 'L', 'A'], 'Ferramentas do mapa: selecionar, mover, marcador, símbolo, texto, linha, área'],
  [['Del'], 'Excluir elemento selecionado no mapa'],
  [['Enter'], 'Concluir linha/área no mapa'],
];

export function SettingsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, setTheme, motion, setMotion, fontScale, setFontScale } = useUI();
  const [estimate, setEstimate] = useState<Awaited<ReturnType<typeof storageEstimate>>>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const lastBackup = useLiveQuery(() => getSetting<number | null>('lastBackupAt', null), []);
  const universes = useLiveQuery(() => db.universes.count(), []);

  const refreshEstimate = () => storageEstimate().then(setEstimate);
  useEffect(() => {
    refreshEstimate();
  }, []);
  useEffect(() => {
    if (location.hash) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 50);
  }, [location.hash]);

  const backup = async () => {
    setBusy('backup');
    try {
      const blob = await exportFullBackup();
      downloadBlob(blob, `atlas-backup-${new Date().toISOString().slice(0, 10)}.zip`);
      toast('Backup completo gerado.');
    } catch (e) {
      errorToast(e);
    } finally {
      setBusy(null);
    }
  };
  const [pendingRestore, setPendingRestore] = useState<File | null>(null);
  const restore = async (file: File, mode: 'replace' | 'merge') => {
    setPendingRestore(null);
    if (mode === 'replace' && !(await confirmAction({ title: 'Substituir todos os dados?', message: 'Todos os universos atuais deste navegador serão apagados e trocados pelos do backup. Esta ação não pode ser desfeita.', confirmLabel: 'Substituir tudo', danger: true, typeToConfirm: 'SUBSTITUIR' }))) return;
    setBusy('restore');
    try {
      const n = await restoreFullBackup(file, mode);
      toast(`${n} universo(s) restaurado(s).`);
      refreshEstimate();
    } catch (e) {
      errorToast(e);
    } finally {
      setBusy(null);
    }
  };

  const usagePct = estimate && estimate.quota ? estimate.usage / estimate.quota : 0;
  return (
    <div className="page-enter mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex items-center gap-3">
        <Button variant="ghost" icon="arrow-right" className="[&>svg]:rotate-180" onClick={() => navigate(-1)}>
          Voltar
        </Button>
        <h1 className="font-display text-3xl font-semibold">Configurações</h1>
      </header>

      <Section title="Aparência e acessibilidade">
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-medium">Tema</div>
              <div className="text-sm text-muted">Escuro (padrão) ou claro, como papel de atlas.</div>
            </div>
            <Choice label="Tema" value={theme} onChange={setTheme} options={[{ id: 'dark', label: 'Escuro' }, { id: 'light', label: 'Claro' }]} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-medium">Animações</div>
              <div className="text-sm text-muted">“Sistema” respeita a preferência de movimento reduzido do seu dispositivo.</div>
            </div>
            <Choice<Motion> label="Animações" value={motion} onChange={setMotion} options={[{ id: 'system', label: 'Sistema' }, { id: 'full', label: 'Completas' }, { id: 'reduced', label: 'Reduzidas' }]} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-medium">Tamanho do texto</div>
              <div className="text-sm text-muted">Aumenta a fonte de toda a interface.</div>
            </div>
            <Choice label="Tamanho do texto" value={fontScale} onChange={setFontScale} options={[{ id: 'normal', label: 'Normal' }, { id: 'large', label: 'Grande' }]} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-medium">Idioma</div>
              <div className="text-sm text-muted">A interface está preparada para tradução; por enquanto, apenas português do Brasil.</div>
            </div>
            <select className="field w-auto" value="pt-BR" disabled aria-label="Idioma">
              <option value="pt-BR">Português (Brasil)</option>
            </select>
          </div>
        </div>
      </Section>

      <Section id="backup" title="Backup e restauração">
        <p className="mb-4 text-sm text-muted">
          Seus dados ficam apenas neste navegador. Limpar os dados do site, trocar de navegador ou de computador pode apagá-los. Faça backups regulares e guarde o arquivo em local seguro.
        </p>
        <div className="mb-4 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm">
          Último backup completo: <strong>{lastBackup ? formatDateTime(lastBackup) : 'nunca'}</strong> · {universes ?? 0} universo(s) neste navegador
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon="hard-drive" disabled={!!busy} onClick={backup}>
            {busy === 'backup' ? 'Gerando…' : 'Fazer backup completo (.zip)'}
          </Button>
          <Button icon="upload" disabled={!!busy} onClick={() => restoreRef.current?.click()}>
            {busy === 'restore' ? 'Restaurando…' : 'Restaurar backup'}
          </Button>
          <Button
            icon="package"
            disabled={!!busy}
            onClick={() => importRef.current?.click()}
          >
            Importar universo (.zip / .json)
          </Button>
        </div>
        <input ref={restoreRef} type="file" accept=".zip,application/zip" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setPendingRestore(f); }} />
        <input
          ref={importRef}
          type="file"
          accept=".zip,.json,application/zip,application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              const u = await importUniverseFile(f);
              toast(`Universo “${u.name}” importado.`);
              navigate(`/u/${u.id}`);
            } catch (err) {
              errorToast(err);
            }
          }}
        />
        <p className="mt-3 text-xs text-faint">Para exportar um único universo, use o menu dele na tela inicial ou a página “Universo”.</p>
      </Section>

      <Section title="Armazenamento">
        {estimate ? (
          <div className="space-y-3">
            <div className="h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(usagePct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Uso do armazenamento">
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(1, usagePct * 100)}%` }} />
            </div>
            <p className="text-sm">
              {formatBytes(estimate.usage)} usados de {formatBytes(estimate.quota)} disponíveis para este site.
            </p>
            <p className="text-sm text-muted">
              {estimate.persisted ? (
                <>
                  <Icon name="shield-check" size={14} className="mr-1 inline text-success" /> Armazenamento persistente ativo: o navegador não apagará os dados automaticamente.
                </>
              ) : (
                'Armazenamento “melhor esforço”: em falta de espaço, o navegador pode limpar dados. Peça armazenamento persistente para reduzir o risco.'
              )}
            </p>
            {!estimate.persisted && (
              <Button
                size="sm"
                icon="shield"
                onClick={async () => {
                  const ok = await requestPersistentStorage();
                  toast(ok ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu agora. Ele costuma conceder a sites instalados ou muito usados.', ok ? 'success' : 'info');
                  refreshEstimate();
                }}
              >
                Solicitar armazenamento persistente
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted">Este navegador não informa o uso de armazenamento.</p>
        )}
      </Section>

      <Section title="Atalhos de teclado">
        <ul className="divide-y divide-line">
          {SHORTCUTS.map(([keys, label]) => (
            <li key={label} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span>{label}</span>
              <span className="flex gap-1">
                {keys.map((k) => (
                  <Kbd key={k}>{k}</Kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-faint">No macOS, use ⌘ no lugar de Ctrl.</p>
      </Section>

      <Section title="Personalização do universo">
        <p className="text-sm text-muted">
          Categorias (tipos), campos e tipos de relação personalizados são definidos por universo, na página <strong>Universo</strong> de cada mundo. Assim, um mundo de ficção científica não mistura suas categorias com as de um mundo de fantasia.
        </p>
      </Section>

      <Section title="Sobre e privacidade">
        <div className="space-y-2 text-sm text-muted">
          <p>
            <strong className="text-ink">{APP_ID}</strong> · formato de dados v{DATA_FORMAT_VERSION}. Software livre (licença MIT), feito com React, Dexie, D3 e outras bibliotecas de código aberto.
          </p>
          <p>Sem conta, sem servidor, sem anúncios e sem telemetria: nada do que você cria sai deste navegador, a não ser pelos arquivos que você mesmo exporta.</p>
          <p>Funciona offline depois do primeiro acesso e pode ser instalado como aplicativo pelo menu do navegador.</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="ghost"
            icon="refresh"
            onClick={async () => {
              await setSetting('onboardingDone', false);
              navigate('/');
            }}
          >
            Rever o tour de boas-vindas
          </Button>
          <Link to="/" className="inline-flex items-center rounded-lg px-3 text-sm text-accent hover:underline">
            Ir para os universos
          </Link>
        </div>
      </Section>
      <Modal
        open={!!pendingRestore}
        onClose={() => setPendingRestore(null)}
        size="sm"
        title="Restaurar backup"
        description={pendingRestore?.name}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingRestore(null)}>
              Cancelar
            </Button>
            <Button onClick={() => pendingRestore && restore(pendingRestore, 'merge')}>Mesclar</Button>
            <Button variant="danger" onClick={() => pendingRestore && restore(pendingRestore, 'replace')}>
              Substituir tudo
            </Button>
          </>
        }
      >
        <ul className="space-y-2 text-sm text-muted">
          <li>
            <strong className="text-ink">Mesclar:</strong> mantém seus universos atuais e adiciona os do backup como novos.
          </li>
          <li>
            <strong className="text-ink">Substituir tudo:</strong> apaga os universos atuais deste navegador e restaura exatamente o conteúdo do backup.
          </li>
        </ul>
      </Modal>
    </div>
  );
}
