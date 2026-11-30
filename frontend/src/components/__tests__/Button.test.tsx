import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Button from "../Button";

test("Button renderiza com a variante primary por padrao", () => {
  const html = renderToStaticMarkup(<Button>Clique aqui</Button>);
  assert.match(html, /bg-primary/);
  assert.match(html, /text-white/);
  assert.match(html, /Clique aqui/);
});

test("Button suporta variante danger com acessibilidade", () => {
  const html = renderToStaticMarkup(<Button variant="danger">Excluir</Button>);
  assert.match(html, /bg-\[#C53030\]/);
  assert.match(html, /Excluir/);
});

test("Button suporta variante secondary", () => {
  const html = renderToStaticMarkup(<Button variant="secondary">Cancelar</Button>);
  assert.match(html, /bg-surface-muted/);
  assert.match(html, /Cancelar/);
});

test("Button exibe estado de loading com spinner acessivel", () => {
  const html = renderToStaticMarkup(<Button isLoading>Enviar</Button>);
  assert.match(html, /animate-spin/);
  assert.match(html, /Carregando\.\.\./);
  assert.match(html, /disabled/);
});

test("Button respeita estado desabilitado", () => {
  const html = renderToStaticMarkup(<Button disabled>Inativo</Button>);
  assert.match(html, /disabled/);
  assert.match(html, /disabled:cursor-not-allowed/);
});

test("Button nao contem emojis", () => {
  const html = renderToStaticMarkup(
    <div>
      <Button variant="primary">Acessar</Button>
      <Button variant="secondary">Secundario</Button>
      <Button variant="outline">Contorno</Button>
      <Button variant="ghost">Fantasma</Button>
      <Button variant="danger">Remover</Button>
    </div>
  );
  // Testa que nao ha caracteres de emoji
  assert.doesNotMatch(html, /[\u{1F300}-\u{1F9FF}]/u);
});
