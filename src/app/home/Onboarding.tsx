import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Modal } from '../../components/ui/Modal';

const STEPS = [
  { icon: 'orbit', title: 'O que é um universo', text: 'Um universo é um espaço independente para um mundo fictício: seus lugares, povos, personagens, história e regras. Você pode ter vários, e eles nunca se misturam.' },
  { icon: 'sparkles', title: 'Criar um universo', text: 'Clique em "Novo universo", dê um nome e pronto. Gênero, capa e módulos podem ser definidos depois. Nada é obrigatório.' },
  { icon: 'lightbulb', title: 'Registrar ideias', text: 'Pressione Ctrl + I a qualquer momento para anotar uma ideia solta. Mais tarde, transforme-a em cidade, personagem, espécie — o que ela virar.' },
  { icon: 'feather', title: 'Criar elementos', text: 'Cada módulo (Geografia, Personagens, Idiomas…) tem fichas com campos opcionais. Preencha só o que faz sentido para o seu mundo; crie campos próprios quando quiser.' },
  { icon: 'share-2', title: 'Conectar registros', text: 'Na ficha de qualquer registro, adicione relações: "vive em", "governa", "descende de", "participou de"… O grafo de Conexões mostra tudo isso de forma navegável.' },
  { icon: 'map', title: 'Criar mapas', text: 'Em Geografia → Mapas, desenhe regiões, rios, rotas e marcadores sobre um fundo em branco ou sobre uma imagem sua. Marcadores abrem as fichas ligadas.' },
  { icon: 'hourglass', title: 'Organizar cronologias', text: 'Crie calendários com meses e eras próprios. Eventos aceitam datas aproximadas e aparecem nas linhas do tempo do mundo, de personagens e de civilizações.' },
  { icon: 'hard-drive', title: 'Salvar e exportar', text: 'Tudo é salvo automaticamente no seu navegador — sem conta, sem servidor. Faça backups em Configurações: o pacote ZIP leva dados, imagens e fichas em Markdown.' },
];

export function Onboarding({ open, onClose, onDemo, onNew }: { open: boolean; onClose: () => void; onDemo: () => void; onNew: () => void }) {
  const [i, setI] = useState(0);
  const s = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <Modal open={open} onClose={onClose} size="md">
      <div className="pt-2 text-center">
        <div className="mb-3 text-[11px] font-semibold tracking-[0.2em] text-accent uppercase">Bem-vindo ao ATLAS · {i + 1}/{STEPS.length}</div>
        <div key={i} className="animate-fade-up">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 text-accent">
            <Icon name={s.icon} size={30} />
          </div>
          <h2 className="font-display text-2xl font-semibold">{s.title}</h2>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted">{s.text}</p>
        </div>
        <div className="mt-6 flex justify-center gap-1.5" aria-hidden>
          {STEPS.map((_, k) => (
            <button key={k} onClick={() => setI(k)} className={`h-1.5 rounded-full transition-all ${k === i ? 'w-6 bg-accent' : 'w-1.5 bg-line-strong'}`} tabIndex={-1} aria-label={`Ir para o passo ${k + 1}`} />
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {!last ? (
            <>
              <Button variant="ghost" onClick={onClose}>
                Pular
              </Button>
              {i > 0 && <Button onClick={() => setI(i - 1)}>Voltar</Button>}
              <Button variant="primary" iconRight="arrow-right" onClick={() => setI(i + 1)}>
                Próximo
              </Button>
            </>
          ) : (
            <>
              <Button icon="compass" onClick={onDemo}>
                Explorar a demonstração
              </Button>
              <Button variant="primary" icon="sparkles" onClick={onNew}>
                Começar meu universo
              </Button>
            </>
          )}
        </div>
        {last && <p className="mt-3 text-xs text-faint">A demonstração é claramente marcada e pode ser excluída a qualquer momento.</p>}
      </div>
    </Modal>
  );
}
