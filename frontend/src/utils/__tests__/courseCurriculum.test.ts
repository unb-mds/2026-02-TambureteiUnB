import assert from "node:assert/strict";
import test from "node:test";
import {
  buildExecutiveGraduationSummary,
  buildPendingHoursSummary,
  getOfficialCurriculumUrl,
  OFFICIAL_CURRICULUM_LINKS,
  SIGAA_COURSES_CONSULTATION_URL,
} from "../courseCurriculum.ts";
import type { MatrizCurricularItem } from "../../types/curso.ts";
import type { HistoricoImportacaoResponse } from "../../types/historico.ts";

test("getOfficialCurriculumUrl retorna link especifico quando informado diretamente no curso", () => {
  const customUrl = "https://sigaa.unb.br/custom/curriculo.jsf?id=999";
  const url = getOfficialCurriculumUrl({
    slug: "engenharia-de-software",
    link_grade_oficial: customUrl,
  });

  assert.equal(url, customUrl);
});

test("getOfficialCurriculumUrl resolve link mapeado pelo slug do curso", () => {
  const softwareUrl = getOfficialCurriculumUrl({ slug: "engenharia-de-software" });
  assert.equal(softwareUrl, OFFICIAL_CURRICULUM_LINKS["engenharia-de-software"]);
  assert.match(softwareUrl, /sigaa\.unb\.br/);
  assert.match(softwareUrl, /id=414924/);

  const aeroUrl = getOfficialCurriculumUrl({ slug: "engenharia-aeroespacial" });
  assert.equal(aeroUrl, OFFICIAL_CURRICULUM_LINKS["engenharia-aeroespacial"]);
  assert.match(aeroUrl, /id=414916/);

  const autoUrl = getOfficialCurriculumUrl({ slug: "engenharia-automotiva" });
  assert.equal(autoUrl, OFFICIAL_CURRICULUM_LINKS["engenharia-automotiva"]);
  assert.match(autoUrl, /id=414919/);

  assert.match(getOfficialCurriculumUrl({ slug: "ciencia-da-computacao" }), /id=414599/);
  assert.match(getOfficialCurriculumUrl({ slug: "direito-diurno" }), /id=414220/);
  assert.match(getOfficialCurriculumUrl({ slug: "enfermagem-diurno" }), /id=414295/);
  assert.match(getOfficialCurriculumUrl({ slug: "enfermagem-enfermeiro-diurno" }), /id=414902/);
  assert.match(getOfficialCurriculumUrl({ slug: "gestao-ambiental" }), /id=414888/);
});

test("OFFICIAL_CURRICULUM_LINKS contem apenas URLs oficiais validas do SIGAA para todos os 161 cursos", () => {
  const entries = Object.entries(OFFICIAL_CURRICULUM_LINKS);
  assert.equal(entries.length, 161);
  for (const [slug, url] of entries) {
    assert.ok(slug.length > 0);
    assert.match(
      url,
      /^https:\/\/sigaa\.unb\.br\/sigaa\/public\/curso\/curriculo\.jsf\?lc=pt_BR&id=\d+$/
    );
  }
});

test("getOfficialCurriculumUrl retorna fallback oficial do SIGAA quando slug nao possui link especifico", () => {
  const fallbackUrl = getOfficialCurriculumUrl({ slug: "curso-inedito-xyz" });
  assert.equal(fallbackUrl, SIGAA_COURSES_CONSULTATION_URL);

  const emptyFallback = getOfficialCurriculumUrl();
  assert.equal(emptyFallback, SIGAA_COURSES_CONSULTATION_URL);
});

test("resolveCourseSlug mapeia nomes de cursos reais para slugs oficiais", async () => {
  const { resolveCourseSlug } = await import("../courseCurriculum.ts");

  assert.equal(resolveCourseSlug("Ciências Econômicas"), "ciencias-economicas");
  assert.equal(resolveCourseSlug("Economia"), "ciencias-economicas");
  assert.equal(
    resolveCourseSlug("CIÊNCIAS CONTÁBEIS/CCA - BACHARELADO - DIURNO"),
    "ciencias-contabeis-diurno"
  );
  assert.equal(
    resolveCourseSlug("CIÊNCIAS CONTÁBEIS/CCA - BACHARELADO - NOTURNO"),
    "ciencias-contabeis-noturno"
  );
  assert.equal(resolveCourseSlug("Ciência da Computação"), "ciencia-da-computacao");
  assert.equal(resolveCourseSlug("Administração (Diurno)"), "administracao-diurno");
  assert.equal(resolveCourseSlug("Administração Noturno"), "administracao-noturno");
  assert.equal(resolveCourseSlug("Direito"), "direito-diurno");
  assert.equal(resolveCourseSlug("Medicina"), "medicina");
  assert.equal(resolveCourseSlug("Engenharia de Software"), "engenharia-de-software");
  assert.equal(resolveCourseSlug("Engenharia Aeroespacial"), "engenharia-aeroespacial");
  assert.equal(resolveCourseSlug("Engenharia Automotiva"), "engenharia-automotiva");
  assert.equal(resolveCourseSlug("Engenharia de Energia"), "engenharia-de-energia");
  assert.equal(resolveCourseSlug("Engenharia Eletrônica"), "engenharia-eletronica");
  assert.equal(resolveCourseSlug("Engenharia Civil"), "engenharia-civil");
  assert.equal(
    resolveCourseSlug("ENGENHARIA CIVIL/ENC - BACHARELADO - DIURNO"),
    "engenharia-civil"
  );
  assert.equal(resolveCourseSlug("Engenharia de Computação"), "engenharia-de-computacao");
  assert.equal(resolveCourseSlug("COMPUTAÇÃO - LICENCIATURA - NOTURNO"), "computacao");
  assert.equal(resolveCourseSlug("Psicologia"), "psicologia-diurno");
  assert.equal(resolveCourseSlug("Farmácia"), "farmacia-diurno");
  assert.equal(resolveCourseSlug("Farmácia Noturno"), "farmacia-noturno");
  assert.equal(resolveCourseSlug("FILOSOFIA/FIL - LICENCIATURA - NOTURNO"), "filosofia-noturno");
  assert.equal(resolveCourseSlug("Medicina Veterinária"), "medicina-veterinaria");
  assert.equal(resolveCourseSlug("Engenharia"), "engenharia");
  assert.equal(resolveCourseSlug(""), "engenharia-de-software");
  assert.equal(resolveCourseSlug(null), "engenharia-de-software");
});

test("buildPendingHoursSummary consolida obrigatorias, optativas e complementares com fallback e dados reais", () => {
  const demo = buildPendingHoursSummary(null);
  assert.equal(demo.totalExigido, 3600);
  assert.equal(demo.totalIntegralizado, 1980);
  assert.equal(demo.totalPendente, 1620);
  assert.equal(demo.percentualTotal, 55);
  assert.deepEqual(
    demo.categorias.map((c) => ({ id: c.id, pendente: c.pendente })),
    [
      { id: "obrigatorias", pendente: 840 },
      { id: "optativas", pendente: 660 },
      { id: "complementares", pendente: 120 },
    ]
  );

  const real = buildPendingHoursSummary({
    exigido: { obrigatorias: 2400, optativas: 600, complementares: 180, total: 3180 },
    integralizado: { obrigatorias: 1800, optativas: 300, complementares: 60, total: 2160 },
    pendente: { obrigatorias: 600, optativas: 300, complementares: 120, total: 1020 },
  });
  assert.equal(real.percentualTotal, 68);
  assert.equal(real.categorias[0].percentualConcluido, 75);
  assert.equal(real.categorias[1].percentualConcluido, 50);
  assert.equal(real.categorias[2].pendente, 120);
  assert.equal(real.categorias[2].percentualConcluido, 33);
});

test("buildExecutiveGraduationSummary cruza aprovacoes, equivalencias e materias em andamento com pre-requisitos", () => {
  const matrizMini: MatrizCurricularItem[] = [
    { codigo: "CIC0004", nome: "APC", periodo_sugerido: 1, ch: 90 },
    { codigo: "FGA0158", nome: "ORIENTACAO A OBJETOS", periodo_sugerido: 3, ch: 60 },
    { codigo: "FGA0146", nome: "ESTRUTURAS DE DADOS 1", periodo_sugerido: 4, ch: 60 },
    { codigo: "FGA0312", nome: "MDS", periodo_sugerido: 4, ch: 60 },
    { codigo: "FGA0003", nome: "COMPILADORES 1", periodo_sugerido: 5, ch: 60 },
    { codigo: "FGA0313", nome: "REQUISITOS DE SOFTWARE", periodo_sugerido: 5, ch: 60 },
    { codigo: "FGA0208", nome: "ARQUITETURA DE SOFTWARE", periodo_sugerido: 6, ch: 60 },
  ];

  const historico: HistoricoImportacaoResponse = {
    autenticidade_estrutural_valida: true,
    dados_academicos: {
      curso: "Engenharia de Software",
      curriculo: "2023",
      status: "Ativo",
      periodo_inicial: "2023/1",
      periodo_atual: 5,
      prazo_conclusao: "2028/2",
      ira: 4.3,
      mp: 4.2,
      data_emissao: "2026-11-26",
      codigo_verificacao: "COD-321",
    },
    carga_horaria: {
      exigido: { obrigatorias: 2400, optativas: 900, complementares: 300, total: 3600 },
      integralizado: { obrigatorias: 1200, optativas: 300, complementares: 150, total: 1650 },
      pendente: { obrigatorias: 1200, optativas: 600, complementares: 150, total: 1950 },
    },
    cursadas: [
      {
        semestre: "2023/1",
        codigo: "CIC0004",
        nome: "APC",
        professores: [],
        ch: 90,
        turma: "01",
        frequencia: 95,
        mencao: "SS",
        situacao: "APR",
        natureza_simbolo: "OBR",
      },
      {
        semestre: "2024/1",
        codigo: "FGA0146",
        nome: "ESTRUTURAS DE DADOS 1",
        professores: [],
        ch: 60,
        turma: "01",
        frequencia: 90,
        mencao: "MS",
        situacao: "APR",
        natureza_simbolo: "OBR",
      },
      // Codigo antigo equivalente a FGA0312 (MDS)
      {
        semestre: "2024/2",
        codigo: "FGA0138",
        nome: "METODOS DE DESENVOLVIMENTO DE SOFTWARE",
        professores: [],
        ch: 60,
        turma: "01",
        frequencia: 92,
        mencao: "MS",
        situacao: "APR",
        natureza_simbolo: "OBR",
      },
    ],
    cursando: [
      {
        semestre: "2026/1",
        codigo: "FGA0158",
        nome: "ORIENTACAO A OBJETOS",
        professores: [],
        ch: 60,
        turma: "01",
        frequencia: null,
        mencao: null,
        situacao: "MATR",
        natureza_simbolo: "OBR",
      },
    ],
    pendentes: [],
    contribuicao: {
      total_elegiveis: 0,
      novas_contribuicoes: 0,
      duplicadas_ignoradas: 0,
      disciplinas_nao_encontradas: [],
      turmas_atualizadas: 0,
      turmas_liberadas_lgpd: 0,
      minimo_amostras_lgpd: 5,
    },
  };

  const summary = buildExecutiveGraduationSummary({
    importedData: historico,
    matrizCurso: matrizMini,
    cursoSlug: "engenharia-de-software",
    nomeCurso: "Engenharia de Software",
    temMatrizCadastrada: true,
  });

  // FGA0003 (depende de FGA0146 aprovada) e FGA0313 (depende de FGA0312 cumprida via equivalencia FGA0138)
  assert.deepEqual(
    summary.liberadasImediatamente.map((d) => d.codigo),
    ["FGA0313", "FGA0003"]
  );
  // FGA0313 vem antes de FGA0003 no mesmo semestre porque destrava FGA0208
  assert.equal(summary.liberadasImediatamente[0].desbloqueia_quantidade, 1);

  // FGA0208 depende de FGA0313 (ainda pendente)
  assert.deepEqual(
    summary.bloqueadas.map((d) => d.codigo),
    ["FGA0208"]
  );
  assert.deepEqual(
    summary.bloqueadas[0].pre_requisitos_pendentes.map((p) => p.codigo),
    ["FGA0313"]
  );
});

test("buildExecutiveGraduationSummary utiliza lista pendentes do historico quando curso nao possui matriz local", () => {
  const historicoSemMatriz: HistoricoImportacaoResponse = {
    autenticidade_estrutural_valida: true,
    dados_academicos: {
      curso: "Filosofia",
      curriculo: "2022",
      status: "Ativo",
      periodo_inicial: "2022/1",
      periodo_atual: 4,
      prazo_conclusao: "2027/1",
      ira: 4.7,
      mp: 4.6,
      data_emissao: "2026-11-26",
      codigo_verificacao: "FIL-01",
    },
    carga_horaria: {
      exigido: { obrigatorias: 2200, optativas: 400, complementares: 200, total: 2800 },
      integralizado: { obrigatorias: 1000, optativas: 100, complementares: 50, total: 1150 },
      pendente: { obrigatorias: 1200, optativas: 300, complementares: 150, total: 1650 },
    },
    cursadas: [],
    cursando: [],
    pendentes: [
      { codigo: "FIL0010", nome: "ETICA 1", ch: 60, matriculado: false },
      { codigo: "FIL0020", nome: "LOGICA 1", ch: 60, matriculado: true },
    ],
    contribuicao: {
      total_elegiveis: 0,
      novas_contribuicoes: 0,
      duplicadas_ignoradas: 0,
      disciplinas_nao_encontradas: [],
      turmas_atualizadas: 0,
      turmas_liberadas_lgpd: 0,
      minimo_amostras_lgpd: 5,
    },
  };

  const summary = buildExecutiveGraduationSummary({
    importedData: historicoSemMatriz,
    matrizCurso: [],
    cursoSlug: "filosofia-diurno",
    nomeCurso: "Filosofia",
    temMatrizCadastrada: false,
  });

  assert.equal(summary.contadores.liberadasImediatamente, 1);
  assert.equal(summary.liberadasImediatamente[0].codigo, "FIL0010");
  assert.equal(summary.liberadasImediatamente[0].origem, "historico_pendentes");
});
