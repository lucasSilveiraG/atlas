import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { EmptyState } from '../../components/ui/Misc';
import { useU } from '../../hooks/useUniverse';
import { MapsTool } from '../../modules/maps/MapsTool';
import { getModule, type ToolId } from '../../modules/registry/modules';
import { DIPLOMATIC_RELATIONS, ECOLOGY_RELATIONS, FAMILY_RELATIONS } from '../../modules/registry/relationTypes';
import { CalendarsTool } from '../../modules/tools/CalendarsTool';
import { DictionaryTool } from '../../modules/tools/DictionaryTool';
import { RelationGraphTool } from '../../modules/tools/RelationGraphTool';
import { RulesTool } from '../../modules/tools/RulesTool';
import { CompareTool, HierarchyTool, OwnershipTool, TimelineTool } from '../../modules/tools/SimpleTools';
import { typesOfModule } from '../../services/typeService';
import { RecordsBrowser } from '../records/RecordsBrowser';

function ToolView({ tool, moduleId }: { tool: ToolId; moduleId: string }) {
  switch (tool) {
    case 'hierarchy':
      return <HierarchyTool moduleId={moduleId} />;
    case 'maps':
      return <MapsTool />;
    case 'foodchain':
      return (
        <RelationGraphTool
          key="foodchain"
          typeIds={['species', 'biome', 'ecosystem']}
          relationTypeIds={[...ECOLOGY_RELATIONS]}
          defaultRelation="preys-on"
          intro="Cadeia alimentar e relações ecológicas: quem caça quem, simbioses, parasitismo e onde cada espécie vive. Arraste os nós; clique duas vezes para abrir a ficha."
          emptyText="Cadastre espécies e biomas para montar a cadeia alimentar."
        />
      );
    case 'taxonomy':
      return (
        <RelationGraphTool
          key="taxonomy"
          typeIds={['taxon', 'species']}
          relationTypeIds={['descends-from', 'derived-from']}
          defaultRelation="descends-from"
          layout="tree"
          hierarchyEdges
          intro="Árvore taxonômica: táxons contêm espécies pelo campo “Pertence a”; ancestralidade evolutiva usa a relação “descende de”."
          emptyText="Crie táxons (reinos, famílias…) e espécies para ver a classificação."
        />
      );
    case 'politics-graph':
      return (
        <RelationGraphTool
          key="politics"
          typeIds={['civilization', 'country', 'organization', 'government']}
          relationTypeIds={[...DIPLOMATIC_RELATIONS]}
          defaultRelation="allied-with"
          intro="Mapa de relações políticas: alianças, rivalidades, guerras, dependência e comércio. Relações com data de fim aparecem tracejadas."
          emptyText="Cadastre civilizações ou países para mapear a diplomacia."
        />
      );
    case 'pantheon':
      return (
        <RelationGraphTool
          key="pantheon"
          typeIds={['deity', 'religion', 'cosmic-entity']}
          relationTypeIds={[...FAMILY_RELATIONS, 'rival-of', 'allied-with', 'worships', 'rules', 'created-by']}
          defaultRelation="parent-of"
          layout="tree"
          intro="Panteão e genealogia divina: parentescos, rivalidades e domínios entre divindades."
          emptyText="Cadastre divindades para montar o panteão."
        />
      );
    case 'family-tree':
      return (
        <RelationGraphTool
          key="family"
          typeIds={['character']}
          relationTypeIds={[...FAMILY_RELATIONS]}
          defaultRelation="parent-of"
          layout="tree"
          intro="Árvore genealógica: use “é pai/mãe de” para gerações, “irmão de” e “cônjuge de” para laços na mesma geração."
          emptyText="Cadastre personagens e relacione-os para construir a árvore."
        />
      );
    case 'org-chart':
      return (
        <RelationGraphTool
          key="org"
          typeIds={['organization', 'character']}
          relationTypeIds={['member-of', 'rules', 'mentor-of', 'allied-with', 'rival-of']}
          defaultRelation="member-of"
          layout="tree"
          hierarchyEdges
          intro="Organograma: divisões ligadas por “Pertence a” e membros por “membro de” ou “governa/lidera”."
          emptyText="Cadastre organizações e membros para ver o organograma."
        />
      );
    case 'compare':
      return <CompareTool typeId="culture" />;
    case 'dictionary':
      return <DictionaryTool />;
    case 'timeline':
      return <TimelineTool focusTypeIds={moduleId === 'characters' ? ['character'] : undefined} />;
    case 'calendars':
      return <CalendarsTool />;
    case 'rules':
      return <RulesTool />;
    case 'ownership':
      return <OwnershipTool />;
  }
}

export function ModulePage() {
  const { uid, moduleId = '', tool } = useParams();
  const { universe, types } = useU();
  const navigate = useNavigate();
  const mod = getModule(moduleId);
  if (!mod || mod.kind !== 'records')
    return (
      <div className="p-8">
        <EmptyState icon="compass" title="Módulo não encontrado">
          <Button onClick={() => navigate(`/u/${uid}`)}>Ir à visão geral</Button>
        </EmptyState>
      </div>
    );
  const enabled = universe.enabledModules.includes(mod.id);
  const typesIn = typesOfModule(mod.id, types);
  const activeTool = mod.tools?.find((t) => t.id === tool);
  const base = `/u/${universe.id}/m/${mod.id}`;

  return (
    <div className="page-enter mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-start gap-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/12 text-accent">
          <Icon name={mod.icon} size={22} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold sm:text-3xl">{mod.label}</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted">{mod.description}</p>
        </div>
      </header>
      {!enabled && (
        <div className="mb-4 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
          Este módulo está desativado neste universo (não aparece no menu nem conta no progresso).{' '}
          <Link to={`/u/${universe.id}/universe#modules`} className="font-medium text-accent underline">
            Ativar nas configurações do universo
          </Link>
        </div>
      )}
      {mod.tools && mod.tools.length > 0 && (
        <nav className="no-scrollbar mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line" aria-label="Seções do módulo">
          {[{ id: '', label: 'Registros' }, ...mod.tools].map((t) => {
            const active = (t.id || undefined) === activeTool?.id;
            return (
              <Link
                key={t.id || 'records'}
                to={t.id ? `${base}/${t.id}` : base}
                className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${active ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}
                aria-current={active ? 'page' : undefined}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>
      )}
      {activeTool ? <ToolView tool={activeTool.id} moduleId={mod.id} /> : <RecordsBrowser key={mod.id} moduleId={mod.id} typesInModule={typesIn} help={mod.help} />}
    </div>
  );
}
