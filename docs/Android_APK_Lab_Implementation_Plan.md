# Android APK Lab Implementation Plan

## 1. Системные требования
- GPU: RTX 3070 8 GB
- RAM: 64 GB
- CPU: Ryzen 3700X
- Модель Ollama: qwen3:8b

## 2. Структура проекта
- C:\Apk Hack\apks\[Имя APK] (основная папка для проекта)
  - original (исходный APK-файл)
  - modified (изменённый APK-файл)
  - decompressed (разархивированные файлы APK)

## 3. Инструменты
- Ollama (qwen3:8b) для анализа и модификации APK
- apktool для декомпиляции APK
- jadx для анализа кода
- PowerShell/CMD для автоматизации

## 4. Этапы работы
1. Разархивировать APK в decompressed
2. Аналитика с помощью Ollama
3. Модификация кода в modified
4. Пересборка APK
5. Тестирование
