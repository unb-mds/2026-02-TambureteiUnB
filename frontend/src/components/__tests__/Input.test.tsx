import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Input from "../Input";

test("Input renderiza label associado por id semantico", () => {
  const html = renderToStaticMarkup(<Input label="Nome completo" id="nome-id" />);
  assert.match(html, /for="nome-id"/);
  assert.match(html, /id="nome-id"/);
  assert.match(html, /Nome completo/);
});

test("Input exibe estado de erro com aria-invalid e role alert", () => {
  const html = renderToStaticMarkup(
    <Input label="Email" error="Formato de email invalido" id="email-test" />
  );
  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /role="alert"/);
  assert.match(html, /Formato de email invalido/);
  assert.match(html, /border-red-500/);
});

test("Input exibe texto de auxilio quando fornecido", () => {
  const html = renderToStaticMarkup(
    <Input label="Senha" helperText="Minimo de 8 caracteres" id="senha-test" />
  );
  assert.match(html, /Minimo de 8 caracteres/);
  assert.match(html, /aria-describedby="senha-test-helper"/);
});

test("Input respeita estado desabilitado", () => {
  const html = renderToStaticMarkup(<Input disabled label="Bloqueado" />);
  assert.match(html, /disabled/);
  assert.match(html, /disabled:cursor-not-allowed/);
});

test("Input nao contem emojis", () => {
  const html = renderToStaticMarkup(
    <Input label="Campo de teste" helperText="Texto de orientacao" error="Erro amigavel" />
  );
  assert.doesNotMatch(html, /[\u{1F300}-\u{1F9FF}]/u);
});
