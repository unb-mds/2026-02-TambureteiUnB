import csv
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from typing import Dict, List


SITUACAO_PARA_CAMPO: Dict[str, str] = {
    "Aprovado": "aprovados",
    "Reprovados por Nota": "reprovados_nota",
    "Reprovado por Falta": "reprovados_falta",
    "Trancado": "trancamentos",
}


@dataclass(frozen=True)
class MetricaLAIRegistro:
    codigo_disciplina: str
    ano: int
    semestre: int
    matriculados: int
    aprovados: int
    reprovados_nota: int
    reprovados_falta: int
    trancamentos: int
    taxa_aprovacao: Decimal


@dataclass
class LAIExtractionResult:
    registros: List[MetricaLAIRegistro] = field(default_factory=list)
    linhas_lidas: int = 0
    linhas_malformadas: int = 0
    pares_verao_descartados: int = 0
    pares_suprimidos_descartados: int = 0
    pares_abaixo_lgpd_descartados: int = 0


class LAIExtractor:
    """
    Extrator dedicado para planilhas CSV agregadas da LAI / UnB (2024-2025).

    Respeita campos entre aspas com virgulas internas, mapeia as quatro situacoes
    oficiais e descarta periodos de verao, pares suprimidos pela UnB e linhas
    malformadas sem contaminar os pares validos.
    """

    def extract(self, input_file: str) -> LAIExtractionResult:
        if not input_file:
            raise ValueError("Informe o caminho do arquivo CSV da LAI em --input-lai.")

        caminho = Path(input_file)
        if not caminho.exists() or not caminho.is_file():
            raise FileNotFoundError(f"Arquivo CSV da LAI nao encontrado: {input_file}")

        with caminho.open("r", encoding="utf-8-sig", newline="") as f:
            linhas_limpas = [line.rstrip("\r\n\t ") for line in f if line.strip()]

        if not linhas_limpas:
            return LAIExtractionResult()

        reader = csv.reader(linhas_limpas)
        cabecalho = [c.strip().lower() for c in next(reader, [])]

        if "matriculados" in cabecalho and "aprovados" in cabecalho:
            return self._parse_csv_pivotado(cabecalho, reader)
        return self._parse_csv_bruto_lai(reader)

    @staticmethod
    def _calcular_taxa(aprovados: int, matriculados: int) -> Decimal:
        return (Decimal(aprovados * 100) / Decimal(matriculados)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

    def _parse_csv_bruto_lai(self, reader) -> LAIExtractionResult:
        resultado = LAIExtractionResult()
        grupos = defaultdict(
            lambda: {
                "suprimido": False,
                "verao": False,
                "malformado": False,
                "contagens": Counter(),
            }
        )

        for cols in reader:
            resultado.linhas_lidas += 1
            if len(cols) != 7:
                resultado.linhas_malformadas += 1
                if len(cols) >= 3:
                    try:
                        grupos[(int(cols[0].strip()), int(cols[1].strip()), cols[2].strip().upper())]["malformado"] = True
                    except ValueError:
                        pass
                continue

            ano_s, per_s, cod_s, _nome_s, sit_s, qtd_s, obs_s = [c.strip() for c in cols]
            try:
                ano = int(ano_s)
                periodo = int(per_s)
            except ValueError:
                resultado.linhas_malformadas += 1
                continue

            codigo = cod_s.upper()
            if not codigo:
                resultado.linhas_malformadas += 1
                continue

            grupo = grupos[(ano, periodo, codigo)]
            if periodo not in (1, 2):
                grupo["verao"] = True
                continue

            if obs_s or qtd_s == "":
                grupo["suprimido"] = True
                continue

            campo = SITUACAO_PARA_CAMPO.get(sit_s)
            if campo is None:
                resultado.linhas_malformadas += 1
                grupo["malformado"] = True
                continue

            try:
                qtd = int(qtd_s)
                if qtd < 0:
                    raise ValueError("Quantidade negativa")
            except ValueError:
                resultado.linhas_malformadas += 1
                grupo["malformado"] = True
                continue

            grupo["contagens"][campo] += qtd

        for (ano, periodo, codigo), grupo in sorted(grupos.items()):
            if grupo["verao"]:
                resultado.pares_verao_descartados += 1
                continue
            if grupo["malformado"]:
                continue
            if grupo["suprimido"]:
                resultado.pares_suprimidos_descartados += 1
                continue

            apr = grupo["contagens"]["aprovados"]
            rep_n = grupo["contagens"]["reprovados_nota"]
            rep_f = grupo["contagens"]["reprovados_falta"]
            tranc = grupo["contagens"]["trancamentos"]
            mat = apr + rep_n + rep_f + tranc
            if mat < 5:
                resultado.pares_abaixo_lgpd_descartados += 1
                continue

            resultado.registros.append(
                MetricaLAIRegistro(
                    codigo_disciplina=codigo,
                    ano=ano,
                    semestre=periodo,
                    matriculados=mat,
                    aprovados=apr,
                    reprovados_nota=rep_n,
                    reprovados_falta=rep_f,
                    trancamentos=tranc,
                    taxa_aprovacao=self._calcular_taxa(apr, mat),
                )
            )

        return resultado

    def _parse_csv_pivotado(self, cabecalho: List[str], reader) -> LAIExtractionResult:
        resultado = LAIExtractionResult()
        idx = {nome: pos for pos, nome in enumerate(cabecalho)}
        col_sem = idx.get("semestre", idx.get("periodo"))

        for cols in reader:
            resultado.linhas_lidas += 1
            if len(cols) < len(cabecalho) or col_sem is None:
                resultado.linhas_malformadas += 1
                continue
            try:
                ano = int(cols[idx["ano"]].strip())
                semestre = int(cols[col_sem].strip())
                codigo = cols[idx["codigo_disciplina"]].strip().upper()
                apr = int(cols[idx["aprovados"]].strip())
                rep_n = int(cols[idx["reprovados_nota"]].strip())
                rep_f = int(cols[idx["reprovados_falta"]].strip())
                tranc = int(cols[idx["trancamentos"]].strip())
            except (KeyError, ValueError):
                resultado.linhas_malformadas += 1
                continue

            if not codigo:
                resultado.linhas_malformadas += 1
                continue
            if semestre not in (1, 2):
                resultado.pares_verao_descartados += 1
                continue

            mat = apr + rep_n + rep_f + tranc
            if mat < 5:
                resultado.pares_abaixo_lgpd_descartados += 1
                continue

            resultado.registros.append(
                MetricaLAIRegistro(
                    codigo_disciplina=codigo,
                    ano=ano,
                    semestre=semestre,
                    matriculados=mat,
                    aprovados=apr,
                    reprovados_nota=rep_n,
                    reprovados_falta=rep_f,
                    trancamentos=tranc,
                    taxa_aprovacao=self._calcular_taxa(apr, mat),
                )
            )

        return resultado
