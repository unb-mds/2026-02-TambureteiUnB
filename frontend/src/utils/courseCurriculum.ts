/**
 * Mapeamento e utilitários para resolução de link oficial da Grade Curricular da UnB,
 * árvore de pré-requisitos e visão executiva de pendências da graduação.
 */

import type { MatrizCurricularItem } from "../types/curso.ts";
import type {
  DisciplinaElegivelItem,
  DisciplinaPreRequisitoAvaliado,
  HistoricoCargaHoraria,
  HistoricoComponenteItem,
  HistoricoImportacaoResponse,
  ResumoExecutivoGraduacao,
  ResumoHorasPendentes,
} from "../types/historico.ts";

// Mapeamento com links oficiais verificados dos 161 cursos da UnB no catálogo público do SIGAA
// Fonte: https://sigaa.unb.br/sigaa/public/curso/lista.jsf?nivel=G
export const OFFICIAL_CURRICULUM_LINKS: Record<string, string> = {
  "administracao-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414112",
  "administracao-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414099",
  "agronomia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414196",
  "arquitetura-e-urbanismo-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414180",
  "arquitetura-e-urbanismo-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414181",
  "arquivologia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414931",
  "artes-cenicas-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414437",
  "artes-cenicas-interpretacao-teatral": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414436",
  "artes-cenicas-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702696",
  "artes-visuais-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414552",
  "artes-visuais-darcy-ribeiro-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414544",
  "artes-visuais-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=434774",
  "artes-visuais-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414544",
  "artes-visuais-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414551",
  "biblioteconomia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414940",
  "biotecnologia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414371",
  "ciencia-da-computacao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414599",
  "ciencia-politica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414892",
  "ciencias-ambientais": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414667",
  "ciencias-biologicas-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414391",
  "ciencias-biologicas-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414393",
  "ciencias-biologicas-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414392",
  "ciencias-contabeis-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414130",
  "ciencias-contabeis-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414131",
  "ciencias-economicas": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414699",
  "ciencias-naturais-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702702",
  "ciencias-naturais-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702703",
  "ciencias-sociais-antropologia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414407",
  "ciencias-sociais-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414404",
  "ciencias-sociais-latino-americanas": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=21775010",
  "ciencias-sociais-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702695",
  "ciencias-sociais-sociologia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414425",
  "computacao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414608",
  "comunicacao-assistiva-traducao-e-interpretacao-em-lingua-brasileira-de-sinais-libras-em-contexto-comunitario": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=22308018",
  "comunicacao-social-audiovisual": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414151",
  "comunicacao-social-comunicacao-organizacional": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414137",
  "comunicacao-social-publicidade-e-propaganda": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414156",
  "design-programacao-visual": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414970",
  "design-projeto-do-produto": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414971",
  "direito-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414220",
  "direito-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414221",
  "educacao-do-campo-ciencias-da-natureza": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414881",
  "educacao-do-campo-ciencias-da-natureza-e-matematica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414882",
  "educacao-do-campo-linguagens-artes-e-literatura": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414885",
  "educacao-do-campo-matematica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414886",
  "educacao-fisica-ciclo-basico": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=15958221",
  "educacao-fisica-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414276",
  "educacao-fisica-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414274",
  "enfermagem-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414295",
  "enfermagem-enfermeiro-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414902",
  "engenharia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414915",
  "engenharia-aeroespacial": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414916",
  "engenharia-ambiental": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414345",
  "engenharia-ambiental-e-sanitaria": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=20559118",
  "engenharia-automotiva": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414919",
  "engenharia-civil": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414350",
  "engenharia-de-computacao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414610",
  "engenharia-de-energia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414922",
  "engenharia-de-producao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414326",
  "engenharia-de-redes-de-comunicacao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414330",
  "engenharia-de-software": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414924",
  "engenharia-eletrica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414360",
  "engenharia-eletronica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414926",
  "engenharia-florestal": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414342",
  "engenharia-mecanica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414368",
  "engenharia-mecatronica-controle-e-automacao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414333",
  "engenharia-quimica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414862",
  "estatistica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414620",
  "farmacia-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414906",
  "farmacia-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414286",
  "farmacia-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414287",
  "filosofia-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414713",
  "filosofia-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414714",
  "filosofia-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414715",
  "fisica-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414663",
  "fisica-computacional": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414662",
  "fisica-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414664",
  "fisica-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414657",
  "fisioterapia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414908",
  "fonoaudiologia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414909",
  "geofisica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414669",
  "geografia-darcy-ribeiro-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414687",
  "geografia-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414730",
  "geografia-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414731",
  "geologia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414677",
  "gestao-ambiental": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414888",
  "gestao-de-agronegocios": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414198",
  "gestao-de-politicas-publicas": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414093",
  "gestao-do-agronegocio": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414889",
  "historia-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702700",
  "historia-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414745",
  "historia-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414748",
  "inteligencia-artificial": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=20429361",
  "jornalismo": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414165",
  "letras-lingua-e-literatura-japonesa": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414779",
  "letras-lingua-espanhola-e-literatura-espanhola-e-hispano-americana": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414782",
  "letras-lingua-francesa-e-respectiva-literatura-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414795",
  "letras-lingua-francesa-e-respectiva-literatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414795",
  "letras-lingua-francesa-e-respectiva-literatura-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414796",
  "letras-lingua-inglesa-e-respectiva-literatura-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414809",
  "letras-lingua-inglesa-e-respectiva-literatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702701",
  "letras-lingua-inglesa-e-respectiva-literatura-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702701",
  "letras-lingua-portuguesa-e-respectiva-literatura-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414843",
  "letras-lingua-portuguesa-e-respectiva-literatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414772",
  "letras-lingua-portuguesa-e-respectiva-literatura-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414844",
  "letras-lingua-portuguesa-e-respectiva-literatura-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414845",
  "letras-portugues-do-brasil-como-segunda-lingua": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414848",
  "letras-traducao-espanhol": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414775",
  "letras-traducao-frances": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414813",
  "letras-traducao-ingles": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414822",
  "lingua-de-sinais-brasileira-portugues-como-segunda-lingua": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414849",
  "linguas-estrangeiras-aplicadas-msi": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414823",
  "matematica-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414639",
  "matematica-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414638",
  "matematica-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414640",
  "medicina": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414280",
  "medicina-veterinaria": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414202",
  "museologia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702704",
  "musica-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=702698",
  "musica-canto": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414465",
  "musica-clarineta": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414469",
  "musica-composicao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414473",
  "musica-contrabaixo": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414479",
  "musica-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414430",
  "musica-fagote": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414484",
  "musica-flauta": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414489",
  "musica-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414459",
  "musica-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414460",
  "musica-oboe": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414495",
  "musica-piano": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414500",
  "musica-regencia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414504",
  "musica-saxofone": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414509",
  "musica-trombone": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414513",
  "musica-trompa": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=1841275",
  "musica-trompete": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414523",
  "musica-viola": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414528",
  "musica-violao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414533",
  "musica-violino": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414538",
  "musica-violoncelo": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414543",
  "nutricao": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414314",
  "odontologia": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414321",
  "pedagogia-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414231",
  "pedagogia-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414229",
  "pedagogia-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414230",
  "psicologia-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414960",
  "psicologia-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414962",
  "psicologia-licenciatura-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414961",
  "psicologia-psicologo-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414962",
  "quimica-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414870",
  "quimica-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414871",
  "quimica-tecnologica": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414873",
  "relacoes-internacionais": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414899",
  "saude-coletiva-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414912",
  "saude-coletiva-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414291",
  "servico-social-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414764",
  "servico-social-noturno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414765",
  "teatro": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=694213",
  "teoria-critica-e-historia-da-arte": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414435",
  "terapia-ocupacional": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414914",
  "turismo-bacharelado-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=414088",
  "turismo-diurno": "https://sigaa.unb.br/sigaa/public/curso/curriculo.jsf?lc=pt_BR&id=21916613",
};

// URL de consulta pública geral do SIGAA quando não houver ID direto
export const SIGAA_COURSES_CONSULTATION_URL =
  "https://sigaa.unb.br/sigaa/public/curso/lista.jsf?nivel=G";

function slugifyCourseFragment(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Normaliza o nome do curso (como extraído do SIGAA ou informado pelo usuário)
 * para um dos slugs oficiais mapeados no sistema.
 */
export function resolveCourseSlug(courseName?: string | null): string {
  if (!courseName) return "engenharia-de-software";

  const ascii = courseName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  if (!ascii) return "engenharia-de-software";

  const isNoturno = /\bnoturno\b/.test(ascii);
  const isLicenciatura = /\blicenciatura\b/.test(ascii);
  const isBacharelado = /\bbacharelado\b/.test(ascii);
  const shiftSuffix = isNoturno ? "noturno" : "diurno";

  // Remove sufixos institucionais do SIGAA (ex.: "/CCA - BACHARELADO - DIURNO", "(Noturno)")
  const beforeSlash = ascii.split("/")[0].trim();
  const cleanedBase = beforeSlash
    .replace(/\((?:diurno|noturno|bacharelado|licenciatura|integral|vespertino|matutino)\)/g, " ")
    .replace(/\s*-\s*(?:bacharelado|licenciatura|diurno|noturno|integral|vespertino|matutino)\b/g, " ")
    .replace(/\b(?:bacharelado|licenciatura|diurno|noturno)\b$/g, " ")
    .trim();

  const normalizedFull = slugifyCourseFragment(ascii);
  const baseSlug = slugifyCourseFragment(cleanedBase);

  // 1. Tentativa direta nos 161 cursos oficiais (evita colisoes entre Engenharias e Computacao)
  const candidates = [
    normalizedFull,
    isNoturno && baseSlug ? `${baseSlug}-noturno` : "",
    isLicenciatura && baseSlug ? `${baseSlug}-licenciatura-${shiftSuffix}` : "",
    isLicenciatura && baseSlug ? `${baseSlug}-licenciatura-diurno` : "",
    isBacharelado && baseSlug ? `${baseSlug}-bacharelado-${shiftSuffix}` : "",
    isBacharelado && baseSlug ? `${baseSlug}-bacharelado-diurno` : "",
    baseSlug,
    baseSlug ? `${baseSlug}-${shiftSuffix}` : "",
    baseSlug ? `${baseSlug}-diurno` : "",
    baseSlug ? `${baseSlug}-noturno` : "",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (OFFICIAL_CURRICULUM_LINKS[candidate]) {
      return candidate;
    }
  }

  // 2. Aliases frequentes para nomes abreviados ou sem prefixo
  if (ascii.includes("software")) return "engenharia-de-software";
  if (ascii.includes("aeroespacial")) return "engenharia-aeroespacial";
  if (ascii.includes("automotiva")) return "engenharia-automotiva";
  if (ascii.includes("energia")) return "engenharia-de-energia";
  if (ascii.includes("eletronica")) return "engenharia-eletronica";
  if (ascii.includes("economica") || ascii === "economia") {
    return "ciencias-economicas";
  }
  if (ascii.includes("contabeis") || ascii.includes("contabilidade")) {
    return isNoturno ? "ciencias-contabeis-noturno" : "ciencias-contabeis-diurno";
  }
  if (ascii.includes("arquitetura")) {
    return isNoturno ? "arquitetura-e-urbanismo-noturno" : "arquitetura-e-urbanismo-diurno";
  }
  if (ascii.includes("servico social")) {
    return isNoturno ? "servico-social-noturno" : "servico-social-diurno";
  }
  if (ascii.includes("ciencia da computacao")) {
    return "ciencia-da-computacao";
  }

  // 3. Correspondencia por prefixo nos 161 slugs oficiais (respeitando turno quando possivel)
  const officialKeys = Object.keys(OFFICIAL_CURRICULUM_LINKS);
  if (baseSlug) {
    const prefixMatches = officialKeys.filter(
      (key) => key.startsWith(`${baseSlug}-`) || baseSlug.startsWith(`${key}-`)
    );
    if (prefixMatches.length > 0) {
      const shiftMatch = prefixMatches.find((key) => key.endsWith(`-${shiftSuffix}`));
      return shiftMatch || prefixMatches[0];
    }
  }

  return baseSlug || normalizedFull || "engenharia-de-software";
}

/**
 * Retorna o link oficial da grade curricular do curso na UnB.
 * Se o curso possuir `link_grade_oficial` no payload ou bater no mapa de slugs, retorna a URL específica;
 * Caso contrário, retorna o portal público oficial de graduação da UnB (SIGAA).
 */
export function getOfficialCurriculumUrl(course?: {
  slug?: string;
  link_grade_oficial?: string | null;
}): string {
  if (course?.link_grade_oficial && course.link_grade_oficial.trim().length > 0) {
    return course.link_grade_oficial;
  }

  if (course?.slug) {
    const slugKey = course.slug.toLowerCase().trim();
    if (OFFICIAL_CURRICULUM_LINKS[slugKey]) {
      return OFFICIAL_CURRICULUM_LINKS[slugKey];
    }
  }

  return SIGAA_COURSES_CONSULTATION_URL;
}

// Situações que confirmam conclusão/aprovação no SIGAA da UnB
export const SITUACOES_APROVADAS = new Set([
  "APR",
  "APROVADO",
  "CUMP",
  "CUMPRIDO",
  "DISP",
  "DISPENSADO",
  "APROVADA",
]);

const MENCOES_APROVADAS = new Set(["SS", "MS", "MM"]);

// Mapeamento bidirecional de equivalências curriculares da UnB / FCTE
export const EQUIVALENCIAS_DISCIPLINAS: Record<string, string[]> = {
  FGA0161: ["FGA0302"],
  FGA0302: ["FGA0161"],
  FGA0150: ["FGA0303"],
  FGA0303: ["FGA0150"],
  FGA0250: ["FGA0304"],
  FGA0304: ["FGA0250"],
  FGA0184: ["FGA0307"],
  FGA0307: ["FGA0184"],
  FGA0138: ["FGA0312"],
  FGA0312: ["FGA0138"],
  FGA0172: ["FGA0313"],
  FGA0313: ["FGA0172"],
  FGA0238: ["FGA0314"],
  FGA0314: ["FGA0238"],
  FGA0240: ["FGA0315"],
  FGA0315: ["FGA0240"],
  FGA0206: ["FGA0316"],
  FGA0316: ["FGA0206"],
  FGA0207: ["FGA0317"],
  FGA0317: ["FGA0207"],
};

/**
 * Árvore de pré-requisitos das matrizes curriculares oficiais mapeadas.
 * Cada entrada define uma conjunção (E) de cláusulas; dentro de cada cláusula,
 * múltiplos códigos representam alternativas equivalentes (OU).
 */
export const DISCIPLINE_PREREQUISITES: Record<string, string[][]> = {
  // Ciclo básico / FCTE Engenharias
  MAT0026: [["MAT0025"]],
  MAT0027: [["MAT0026"]],
  FGA0157: [["MAT0025"]],
  FGA0160: [["MAT0026"], ["CIC0004"]],
  FGA0154: [["IFD0171"], ["MAT0026"]],
  FGA0179: [["FGA0154"]],
  ENM0080: [["MAT0027"], ["IFD0171"]],
  ENM0068: [["MAT0026"], ["IFD0171"]],
  ENM0071: [["ENM0080"], ["ENM0068"]],
  FGA0204: [["ENM0080"]],
  FGA0102: [["MAT0027"], ["MAT0031"]],
  FGA0303: [["FGA0163"]],
  FGA0150: [["FGA0163"]],
  FGA0304: [["FGA0303", "FGA0150"]],
  FGA0250: [["FGA0303", "FGA0150"]],
  FGA0307: [["FGA0133"]],
  FGA0184: [["FGA0133"]],
  FGA0287: [["FGA0303", "FGA0150"]],
  FGA0290: [["FGA0287"]],

  // Engenharia de Software (FCTE)
  FGA0158: [["CIC0004"]],
  FGA0108: [["FGA0085"]],
  FGA0142: [["FGA0071"], ["FGA0073"]],
  FGA0146: [["CIC0004"]],
  FGA0312: [["FGA0158"]],
  FGA0003: [["FGA0146"]],
  FGA0030: [["FGA0146"]],
  FGA0137: [["FGA0108"]],
  FGA0170: [["FGA0142"]],
  FGA0173: [["FGA0312"]],
  FGA0313: [["FGA0312"]],
  FGA0060: [["FGA0137"]],
  FGA0124: [["FGA0146"]],
  FGA0208: [["FGA0313"]],
  FGA0211: [["FGA0170"]],
  FGA0314: [["FGA0312"]],
  FGA0315: [["FGA0173"], ["FGA0307", "FGA0184"]],
  FGA0109: [["FGA0170"]],
  FGA0210: [["FGA0158"], ["FGA0003"]],
  FGA0242: [["FGA0314"], ["FGA0208"]],
  FGA0244: [["FGA0211"], ["FGA0030"]],
  FGA0316: [["FGA0208"]],
  FGA0317: [["FGA0314"]],
  FGA0288: [["FGA0312"]],

  // Ciências Econômicas
  ECO0126: [["ECO0019"], ["MAT0025"]],
  ECO0099: [["ECO0019"]],
  ECO0185: [["ECO0126"]],
  ECO0189: [["ECO0099"]],
  ECO0187: [["MAT0025"], ["MAT0031"]],
  ECO0128: [["EST0023"], ["ECO0187"]],
  ECO0054: [["ECO0128"]],
  ECO0194: [["ECO0189"]],
  ECO0141: [["ECO0185"]],
  ECO0072: [["ECO0023"], ["ECO0189"]],
};

export const DEMO_CONCLUIDAS_CODIGOS = [
  "CIC0004",
  "MAT0025",
  "FGA0163",
  "FGA0168",
  "FGA0302",
  "MAT0026",
  "MAT0031",
  "IFD0171",
  "IFD0173",
  "FGA0157",
  "FGA0071",
  "FGA0073",
  "FGA0085",
  "FGA0133",
  "FGA0164",
  "FGA0108",
  "FGA0142",
  "FGA0146",
  "FGA0307",
] as const;

export const DEMO_CURSANDO_CODIGOS = [
  "FGA0158",
  "FGA0160",
  "FGA0303",
  "FGA0312",
  "FGA0137",
  "FGA0173",
] as const;

export const DEMO_CARGA_HORARIA: HistoricoCargaHoraria = {
  exigido: {
    obrigatorias: 2400,
    optativas: 960,
    complementares: 240,
    total: 3600,
  },
  integralizado: {
    obrigatorias: 1560,
    optativas: 300,
    complementares: 120,
    total: 1980,
  },
  pendente: {
    obrigatorias: 840,
    optativas: 660,
    complementares: 120,
    total: 1620,
  },
};

export function normalizeDisciplineCode(codigo: string): string {
  return (codigo || "").trim().toUpperCase();
}

export function getEquivalentCodes(codigo: string): string[] {
  const codeUpper = normalizeDisciplineCode(codigo);
  if (!codeUpper) return [];
  const equivalents = EQUIVALENCIAS_DISCIPLINAS[codeUpper] || [];
  return Array.from(new Set([codeUpper, ...equivalents]));
}

export function getDisciplinePrerequisites(codigo: string): string[][] {
  const codeUpper = normalizeDisciplineCode(codigo);
  if (!codeUpper) return [];
  if (DISCIPLINE_PREREQUISITES[codeUpper]) {
    return DISCIPLINE_PREREQUISITES[codeUpper];
  }
  const equivWithPrereq = (EQUIVALENCIAS_DISCIPLINAS[codeUpper] || []).find(
    (eq) => Boolean(DISCIPLINE_PREREQUISITES[eq])
  );
  return equivWithPrereq ? DISCIPLINE_PREREQUISITES[equivWithPrereq] : [];
}

export function isApprovedHistoryItem(
  item: Pick<HistoricoComponenteItem, "situacao" | "mencao">
): boolean {
  const sit = (item.situacao || "").toUpperCase().trim();
  const mencao = (item.mencao || "").toUpperCase().trim();
  const mencaoAprovada = MENCOES_APROVADAS.has(mencao);
  const sitAprovada = SITUACOES_APROVADAS.has(sit) || sit.includes("APROV");
  return sitAprovada || mencaoAprovada;
}

function clampPercent(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  const pct = Math.round((numerator / denominator) * 100);
  return Math.max(0, Math.min(100, pct));
}

export function buildPendingHoursSummary(
  cargaHoraria?: HistoricoCargaHoraria | null
): ResumoHorasPendentes {
  const source = cargaHoraria || DEMO_CARGA_HORARIA;

  const totalExigido = Math.max(0, source.exigido.total || 0);
  const totalIntegralizado = Math.max(0, source.integralizado.total || 0);
  const totalPendente = Math.max(0, source.pendente.total || 0);

  const obrigExigido = Math.max(0, source.exigido.obrigatorias || 0);
  const obrigIntegralizado = Math.max(0, source.integralizado.obrigatorias || 0);
  const obrigPendente = Math.max(0, source.pendente.obrigatorias || 0);

  const optExigido = Math.max(0, source.exigido.optativas || 0);
  const optIntegralizado = Math.max(0, source.integralizado.optativas || 0);
  const optPendente = Math.max(0, source.pendente.optativas || 0);

  const compExigido = Math.max(0, source.exigido.complementares || 0);
  const compIntegralizado = Math.max(0, source.integralizado.complementares || 0);
  const compPendente = Math.max(0, source.pendente.complementares || 0);

  return {
    totalExigido,
    totalIntegralizado,
    totalPendente,
    percentualTotal: clampPercent(totalIntegralizado, totalExigido),
    categorias: [
      {
        id: "obrigatorias",
        label: "Carga obrigatória",
        exigido: obrigExigido,
        integralizado: obrigIntegralizado,
        pendente: obrigPendente,
        percentualConcluido: clampPercent(obrigIntegralizado, obrigExigido),
      },
      {
        id: "optativas",
        label: "Carga optativa",
        exigido: optExigido,
        integralizado: optIntegralizado,
        pendente: optPendente,
        percentualConcluido: clampPercent(optIntegralizado, optExigido),
      },
      {
        id: "complementares",
        label: "Carga complementar",
        exigido: compExigido,
        integralizado: compIntegralizado,
        pendente: compPendente,
        percentualConcluido: clampPercent(compIntegralizado, compExigido),
      },
    ],
  };
}

function expandClauseCodes(clause: string[]): string[] {
  const expanded = new Set<string>();
  for (const raw of clause) {
    for (const eq of getEquivalentCodes(raw)) {
      expanded.add(eq);
    }
  }
  return Array.from(expanded);
}

function compareEligibleItems(
  a: DisciplinaElegivelItem,
  b: DisciplinaElegivelItem
): number {
  const semA = a.periodo_sugerido ?? 99;
  const semB = b.periodo_sugerido ?? 99;
  if (semA !== semB) return semA - semB;
  if (b.desbloqueia_quantidade !== a.desbloqueia_quantidade) {
    return b.desbloqueia_quantidade - a.desbloqueia_quantidade;
  }
  return a.codigo.localeCompare(b.codigo);
}

export function buildExecutiveGraduationSummary(params: {
  importedData?: HistoricoImportacaoResponse | null;
  matrizCurso: MatrizCurricularItem[];
  cursoSlug: string;
  nomeCurso: string;
  temMatrizCadastrada: boolean;
}): ResumoExecutivoGraduacao {
  const { importedData, matrizCurso, cursoSlug, nomeCurso, temMatrizCadastrada } =
    params;

  const concluidasSet = new Set<string>();
  const cursandoSet = new Set<string>();
  const nameByCode = new Map<string, string>();

  for (const item of matrizCurso) {
    const code = normalizeDisciplineCode(item.codigo);
    if (code && item.nome) {
      nameByCode.set(code, item.nome);
    }
  }

  if (importedData) {
    for (const item of importedData.cursadas || []) {
      const code = normalizeDisciplineCode(item.codigo);
      if (!code) continue;
      if (!nameByCode.has(code) && item.nome) {
        nameByCode.set(code, item.nome);
      }
      if (isApprovedHistoryItem(item)) {
        concluidasSet.add(code);
      }
    }

    for (const item of importedData.cursando || []) {
      const code = normalizeDisciplineCode(item.codigo);
      if (!code) continue;
      if (!nameByCode.has(code) && item.nome) {
        nameByCode.set(code, item.nome);
      }
      if (!getEquivalentCodes(code).some((eq) => concluidasSet.has(eq))) {
        cursandoSet.add(code);
      }
    }

    for (const item of importedData.pendentes || []) {
      const code = normalizeDisciplineCode(item.codigo);
      if (!code) continue;
      if (!nameByCode.has(code) && item.nome) {
        nameByCode.set(code, item.nome);
      }
      if (
        item.matriculado &&
        !getEquivalentCodes(code).some((eq) => concluidasSet.has(eq))
      ) {
        cursandoSet.add(code);
      }
    }
  } else {
    for (const code of DEMO_CONCLUIDAS_CODIGOS) {
      concluidasSet.add(code);
    }
    for (const code of DEMO_CURSANDO_CODIGOS) {
      cursandoSet.add(code);
    }
  }

  let concluidasCount = 0;
  let emAndamentoCount = 0;

  interface PendingCandidate {
    codigo: string;
    nome: string;
    slug?: string | null;
    ch: number;
    creditos?: number;
    departamento?: string;
    periodo_sugerido: number | null;
    origem: "matriz" | "historico_pendentes";
  }

  const pendingCandidates: PendingCandidate[] = [];
  const seenCandidateCodes = new Set<string>();

  if (temMatrizCadastrada && matrizCurso.length > 0) {
    for (const item of matrizCurso) {
      const code = normalizeDisciplineCode(item.codigo);
      if (!code) continue;
      const equivs = getEquivalentCodes(code);
      if (equivs.some((eq) => concluidasSet.has(eq))) {
        concluidasCount += 1;
      } else if (equivs.some((eq) => cursandoSet.has(eq))) {
        emAndamentoCount += 1;
      } else if (!seenCandidateCodes.has(code)) {
        seenCandidateCodes.add(code);
        pendingCandidates.push({
          codigo: code,
          nome: item.nome,
          slug: item.slug ?? null,
          ch: item.ch || 0,
          creditos: item.creditos || (item.ch ? Math.round(item.ch / 15) : undefined),
          departamento: item.departamento,
          periodo_sugerido: item.periodo_sugerido ?? null,
          origem: "matriz",
        });
      }
    }
  } else if (importedData) {
    concluidasCount = concluidasSet.size;
    emAndamentoCount = cursandoSet.size;

    for (const item of importedData.pendentes || []) {
      const code = normalizeDisciplineCode(item.codigo);
      if (!code || item.matriculado) continue;
      const equivs = getEquivalentCodes(code);
      if (
        equivs.some((eq) => concluidasSet.has(eq)) ||
        equivs.some((eq) => cursandoSet.has(eq))
      ) {
        continue;
      }
      if (!seenCandidateCodes.has(code)) {
        seenCandidateCodes.add(code);
        pendingCandidates.push({
          codigo: code,
          nome: item.nome,
          slug: null,
          ch: item.ch || 0,
          creditos: item.ch ? Math.round(item.ch / 15) : undefined,
          periodo_sugerido: null,
          origem: "historico_pendentes",
        });
      }
    }
  }

  // Calcula quantas outras disciplinas pendentes dependem diretamente de cada candidata
  const unlockCountByCode = new Map<string, number>();
  for (const candidate of pendingCandidates) {
    const clauses = getDisciplinePrerequisites(candidate.codigo);
    const countedTargets = new Set<string>();
    for (const clause of clauses) {
      for (const reqCode of expandClauseCodes(clause)) {
        if (!countedTargets.has(reqCode)) {
          countedTargets.add(reqCode);
          unlockCountByCode.set(reqCode, (unlockCountByCode.get(reqCode) || 0) + 1);
        }
      }
    }
  }

  const liberadasImediatamente: DisciplinaElegivelItem[] = [];
  const liberadasAposAtual: DisciplinaElegivelItem[] = [];
  const bloqueadas: DisciplinaElegivelItem[] = [];

  for (const candidate of pendingCandidates) {
    const clauses = getDisciplinePrerequisites(candidate.codigo);
    const cumpridos: DisciplinaPreRequisitoAvaliado[] = [];
    const emAndamento: DisciplinaPreRequisitoAvaliado[] = [];
    const pendentes: DisciplinaPreRequisitoAvaliado[] = [];

    for (const clause of clauses) {
      const expanded = expandClauseCodes(clause);
      const primaryCode = normalizeDisciplineCode(clause[0] || expanded[0] || "");
      const matchedConcluida = expanded.find((eq) => concluidasSet.has(eq));
      const matchedCursando = expanded.find((eq) => cursandoSet.has(eq));

      if (matchedConcluida) {
        cumpridos.push({
          codigo: matchedConcluida,
          nome: nameByCode.get(matchedConcluida) || nameByCode.get(primaryCode),
          status: "Concluída",
        });
      } else if (matchedCursando) {
        emAndamento.push({
          codigo: matchedCursando,
          nome: nameByCode.get(matchedCursando) || nameByCode.get(primaryCode),
          status: "Em andamento",
        });
      } else if (primaryCode) {
        pendentes.push({
          codigo: primaryCode,
          nome: nameByCode.get(primaryCode),
          status: "Pendente",
        });
      }
    }

    const elegibilidade =
      pendentes.length > 0
        ? "bloqueada"
        : emAndamento.length > 0
        ? "liberada_apos_atual"
        : "liberada";

    const candidateEquivs = getEquivalentCodes(candidate.codigo);
    const desbloqueiaQuantidade = candidateEquivs.reduce(
      (max, eq) => Math.max(max, unlockCountByCode.get(eq) || 0),
      0
    );

    const evaluated: DisciplinaElegivelItem = {
      codigo: candidate.codigo,
      nome: candidate.nome,
      slug: candidate.slug,
      ch: candidate.ch,
      creditos: candidate.creditos,
      departamento: candidate.departamento,
      periodo_sugerido: candidate.periodo_sugerido,
      elegibilidade,
      pre_requisitos_cumpridos: cumpridos,
      pre_requisitos_em_andamento: emAndamento,
      pre_requisitos_pendentes: pendentes,
      sem_pre_requisitos: clauses.length === 0,
      origem: candidate.origem,
      desbloqueia_quantidade: desbloqueiaQuantidade,
    };

    if (elegibilidade === "liberada") {
      liberadasImediatamente.push(evaluated);
    } else if (elegibilidade === "liberada_apos_atual") {
      liberadasAposAtual.push(evaluated);
    } else {
      bloqueadas.push(evaluated);
    }
  }

  liberadasImediatamente.sort(compareEligibleItems);
  liberadasAposAtual.sort(compareEligibleItems);
  bloqueadas.sort(compareEligibleItems);

  return {
    cursoSlug,
    nomeCurso,
    temMatrizCadastrada,
    horas: buildPendingHoursSummary(importedData?.carga_horaria),
    contadores: {
      concluidas: concluidasCount,
      emAndamento: emAndamentoCount,
      pendentes: pendingCandidates.length,
      liberadasImediatamente: liberadasImediatamente.length,
      liberadasAposAtual: liberadasAposAtual.length,
      bloqueadas: bloqueadas.length,
    },
    liberadasImediatamente,
    liberadasAposAtual,
    bloqueadas,
  };
}
