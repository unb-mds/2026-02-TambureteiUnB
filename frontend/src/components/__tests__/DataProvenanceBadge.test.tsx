import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DataProvenanceBadge from "../DataProvenanceBadge.tsx";

test("DataProvenanceBadge renderiza corretamente com os valores padrao (DPO)", () => {
  const markup = renderToStaticMarkup(<DataProvenanceBadge />);
  assert.match(markup, /Dados Oficiais \(DPO \/ UnB\)/);
  assert.match(markup, /\(Todos os períodos\)/);
  assert.match(markup, /aria-haspopup="dialog"/);
  assert.match(markup, /aria-expanded="false"/);
});

test("DataProvenanceBadge renderiza a fonte SIGAA_COMUNIDADE e o ano-base informado", () => {
  const markup = renderToStaticMarkup(
    <DataProvenanceBadge
      origem="SIGAA_COMUNIDADE"
      anoBaseOuSemestre="2026.2"
      totalAmostras={85}
    />
  );
  assert.match(markup, /Históricos SIGAA da Comunidade/);
  assert.match(markup, /\(2026.2\)/);
});

test("DataProvenanceBadge exibe o selo de protecao LGPD quando suprimidoPorLgpd for verdadeiro", () => {
  const markup = renderToStaticMarkup(
    <DataProvenanceBadge
      origem="SIGAA_COMUNIDADE"
      anoBaseOuSemestre="2026.1"
      totalAmostras={3}
      suprimidoPorLgpd={true}
      minimoLgpd={5}
    />
  );
  assert.match(markup, /Protegido por LGPD/);
  assert.doesNotMatch(markup, /RN07/);
});

test("DataProvenanceBadge nao contem emojis no texto exibido", () => {
  const markup = renderToStaticMarkup(
    <DataProvenanceBadge
      origem="MISTO"
      anoBaseOuSemestre="2026.1"
      suprimidoPorLgpd={true}
    />
  );

  const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  assert.equal(emojiRegex.test(markup), false);
});
