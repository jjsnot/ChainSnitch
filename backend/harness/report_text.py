"""Localize report headings and fixed predicates without accepting factual prose."""

from __future__ import annotations

import re
from typing import NamedTuple


class Text(NamedTuple):
    facts: str
    hypotheses: str
    sources: str
    questions: str
    net: str
    mixed: str
    unknown: str
    incomplete: str
    graph: str
    follow: str
    empty: str


TEXT = {
    "en": Text("On-chain facts", "Hypotheses and limits", "Internet sources · unverified context",
               "Open questions", "Observed in − out = net, in base units before fees",
               "Prior balance. Later outflows may mix funds", "Opening balance unknown",
               "Partial scan", "Graph incomplete", "Where did the recipient send funds next?",
               "No observed movements"),
    "ru": Text("Ончейн-факты", "Гипотезы и ограничения", "Интернет-источники · непроверенный контекст",
               "Открытые вопросы", "Получено − отправлено = разница в базовых единицах без учёта комиссий",
               "Начальный остаток. Средства могли смешаться", "Начальный баланс неизвестен",
               "Неполная выборка", "Граф неполный", "Куда получатель отправил средства дальше?",
               "Переводов не зафиксировано"),
    "uk": Text("Факти в блокчейні", "Гіпотези й обмеження", "Інтернет-джерела · неперевірений контекст",
               "Відкриті питання", "Отримано − надіслано = різниця в базових одиницях без комісій",
               "Початковий залишок. Кошти могли змішатися", "Початковий баланс невідомий",
               "Неповна вибірка", "Граф неповний", "Куди одержувач надіслав кошти далі?",
               "Переказів не зафіксовано"),
    "de": Text("On-Chain-Fakten", "Hypothesen und Grenzen", "Internetquellen · ungeprüfter Kontext",
               "Offene Fragen", "Eingang − Ausgang = Differenz in Basiseinheiten ohne Gebühren",
               "Anfangssaldo. Mittel könnten vermischt sein", "Anfangssaldo unbekannt",
               "Unvollständige Abfrage", "Graph unvollständig", "Wohin ging das Geld danach?",
               "Keine Überweisungen beobachtet"),
    "fr": Text("Faits sur la chaîne", "Hypothèses et limites", "Sources en ligne · contexte non vérifié",
               "Questions ouvertes", "Entrées − sorties = écart en unités de base hors frais",
               "Solde initial. Mélange possible", "Solde initial inconnu",
               "Recherche partielle", "Graphe incomplet", "Où les fonds sont-ils allés ensuite ?",
               "Aucun transfert observé"),
    "es": Text("Hechos en cadena", "Hipótesis y límites", "Fuentes de internet · contexto sin verificar",
               "Preguntas abiertas", "Entradas − salidas = diferencia en unidades básicas sin comisiones",
               "Saldo inicial. Posible mezcla de fondos", "Saldo inicial desconocido",
               "Búsqueda parcial", "Grafo incompleto", "¿Adónde fueron después los fondos?",
               "Sin transferencias observadas"),
    "it": Text("Fatti sulla blockchain", "Ipotesi e limiti", "Fonti web · contesto non verificato",
               "Domande aperte", "Entrate − uscite = differenza in unità di base senza commissioni",
               "Saldo iniziale. Possibile commistione", "Saldo iniziale sconosciuto",
               "Ricerca parziale", "Grafo incompleto", "Dove sono andati poi i fondi?",
               "Nessun trasferimento osservato"),
    "pt": Text("Fatos na blockchain", "Hipóteses e limites", "Fontes da internet · contexto não verificado",
               "Questões em aberto", "Entradas − saídas = diferença em unidades básicas sem taxas",
               "Saldo inicial. Possível mistura de fundos", "Saldo inicial desconhecido",
               "Busca parcial", "Grafo incompleto", "Para onde foram os fundos depois?",
               "Nenhuma transferência observada"),
    "zh": Text("链上事实", "假设和局限", "网络来源（未经核实）", "待查问题", "转入 − 转出 = 差额（基本单位，不含手续费）",
               "原有余额，资金可能混合", "初始余额未知", "扫描不完整", "图谱不完整", "收款人把资金转到了哪里？", "未观察到转账"),
}


def report_text(goal: str, language: str | None) -> Text:
    if language in TEXT:
        return TEXT[language]
    if re.search("[іїєґ]", goal, re.I):
        return TEXT["uk"]
    if re.search("[а-яё]", goal, re.I):
        return TEXT["ru"]
    if re.search("[一-鿿]", goal):
        return TEXT["zh"]
    return TEXT["en"]
