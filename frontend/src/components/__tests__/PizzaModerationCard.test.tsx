import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PizzaModerationCard from "../PizzaModerationCard";
import type { PizzaModeracaoItem } from "../../types/moderacao";

function makePizzaItem(overrides: Partial<PizzaModeracaoItem> = {}): PizzaModeracaoItem {
  return {
    id: 42,
    turma_id: 10,
    disciplina_id: 7,
    disciplina_codigo: "CIC0004",
    disciplina_nome: "Algoritmos e Programação de Computadores",
    disciplina_slug: "cic0004-algoritmos-e-programacao-de-computadores",
    codigo_turma: "01",
    semestre_referencia: "2026.2",
    professores: ["Docente Exemplo"],
    tipo_envio: "IMAGEM",
    taxa_aprovacao: null,
    taxa_reprovacao_nota: null,
    taxa_reprovacao_falta: null,
    taxa_trancamento: null,
    possui_imagem: true,
    created_at: "2026-12-02T19:00:00Z",
    quantidade_envios: 1,
    outros_iguais: 0,
    minimo_outros_iguais: 2,
    selo_verde: true,
    ...overrides,
  };
}

test("PizzaModerationCard renderiza campos de percentuais junto ao bloco de imagem para envios com print", () => {
  const markup = renderToStaticMarkup(
    createElement(PizzaModerationCard, {
      item: makePizzaItem(),
      disabled: false,
      onDecision: async () => {},
      onPreviewImage: () => {},
    }),
  );

  assert.match(markup, /Imagem do gráfico enviada pelo estudante/);
  assert.match(markup, /Aprovação \(%\)/);
  assert.match(markup, /Reprovação \(%\)/);
  assert.match(markup, /Por Falta \(%\)/);
  assert.match(markup, /Trancamento \(%\)/);
  assert.match(markup, /Observação da moderação/);
});

test("PizzaModerationCard mantém ampliação inline para digitação simultânea e preserva opção de tela cheia", () => {
  const filePath = path.resolve(
    process.cwd(),
    "src/components/PizzaModerationCard.tsx",
  );
  const source = fs.readFileSync(filePath, "utf-8");

  assert.match(source, /useState\(false\)/);
  assert.match(source, /Reduzir imagem/);
  assert.match(source, /Ampliar imagem/);
  assert.match(source, /max-h-\[540px\] w-full/);
  assert.match(source, /Tela cheia/);
  assert.match(source, /onPreviewImage\(item, imagemUrl\)/);
});
