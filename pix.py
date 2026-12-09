"""Geração do Pix "Copia e Cola" (BR Code, padrão EMV do Banco Central) e QR Code.

O código gerado é um Pix estático: qualquer app de banco brasileiro lê o QR Code
ou o texto copia-e-cola, já com a chave, o nome do recebedor e o valor preenchidos.
"""
import re
import unicodedata
from decimal import Decimal, InvalidOperation

import segno

KEY_TYPES = {
    'email': 'E-mail',
    'cpf': 'CPF',
    'cnpj': 'CNPJ',
    'phone': 'Celular',
    'random': 'Chave aleatória',
}


def _ascii(text: str, limit: int) -> str:
    text = unicodedata.normalize('NFKD', text or '').encode('ascii', 'ignore').decode()
    text = re.sub(r'[^A-Za-z0-9 .\-]', '', text).strip().upper()
    return text[:limit]


def normalize_key(key: str, key_type: str) -> str:
    key = (key or '').strip()
    if key_type in ('cpf', 'cnpj'):
        return re.sub(r'\D', '', key)
    if key_type == 'phone':
        digits = re.sub(r'\D', '', key)
        if digits.startswith('55') and len(digits) in (12, 13):
            return '+' + digits
        return '+55' + digits
    if key_type == 'email':
        return key.lower()
    if key_type == 'random':
        return key.lower()
    return key


def validate_key(key: str, key_type: str) -> str | None:
    """Retorna uma mensagem de erro ou None se a chave parece válida."""
    k = normalize_key(key, key_type)
    if not k:
        return 'Informe a chave Pix.'
    if key_type == 'cpf' and len(k) != 11:
        return 'CPF deve ter 11 dígitos.'
    if key_type == 'cnpj' and len(k) != 14:
        return 'CNPJ deve ter 14 dígitos.'
    if key_type == 'phone' and not re.fullmatch(r'\+55\d{10,11}', k):
        return 'Celular deve ter DDD + número (ex.: 11 91234-5678).'
    if key_type == 'email' and not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', k):
        return 'E-mail inválido.'
    if key_type == 'random' and not re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', k):
        return 'Chave aleatória deve estar no formato xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.'
    if len(k) > 77:
        return 'Chave muito longa.'
    return None


def _field(fid: str, value: str) -> str:
    return f'{fid}{len(value):02d}{value}'


def crc16(payload: str) -> str:
    crc = 0xFFFF
    for byte in payload.encode('utf-8'):
        crc ^= byte << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) if crc & 0x8000 else (crc << 1)
            crc &= 0xFFFF
    return f'{crc:04X}'


def parse_amount(raw) -> Decimal | None:
    if raw in (None, ''):
        return None
    try:
        value = Decimal(str(raw).replace(',', '.')).quantize(Decimal('0.01'))
    except InvalidOperation:
        raise ValueError('Valor inválido.')
    if value <= 0:
        return None
    if value > Decimal('100000'):
        raise ValueError('Valor muito alto.')
    return value


def build_payload(key: str, key_type: str, name: str, city: str,
                  amount: Decimal | None = None, description: str = '', txid: str = '***') -> str:
    account = _field('00', 'br.gov.bcb.pix') + _field('01', normalize_key(key, key_type))
    desc = _ascii(description, 40)
    if desc:
        account += _field('02', desc)
    payload = (
        _field('00', '01')
        + _field('26', account)
        + _field('52', '0000')
        + _field('53', '986')
        + (_field('54', f'{amount:.2f}') if amount else '')
        + _field('58', 'BR')
        + _field('59', _ascii(name, 25) or 'NXV')
        + _field('60', _ascii(city, 15) or 'BRASIL')
        + _field('62', _field('05', re.sub(r'[^A-Za-z0-9]', '', txid)[:25] or '***'))
        + '6304'
    )
    return payload + crc16(payload)


def qr_svg(payload: str) -> str:
    qr = segno.make(payload, error='m', micro=False)
    return qr.svg_inline(scale=6, border=2, dark='#0b0a1a', light='#ffffff')
