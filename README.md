# OptiRay

**Менеджер подключений Xray, Hysteria и маршрутизации для Keenetic с Entware.**

OptiRay написан на Go и управляется через адаптивный веб-интерфейс.

[Канал Telegram](https://t.me/optiray_project) · [Чат проекта](https://t.me/optiray_project_chat) · [Релизы](https://github.com/HOLLL-DZ/OptiRay/releases)

![Возможности OptiRay](docs/images/optiray-features.svg)

<details>
<summary><b>Скриншоты интерфейса</b></summary>
<br>
<p><b>Главная страница</b></p>
<p><img src="docs/images/optiray-manager.png" alt="OptiRay Manager — подписки и серверы"></p>
<p><b>Маршрутизация</b></p>
<p><img src="docs/images/optiray-routing.png" alt="OptiRay — редактор правил OptiRout"></p>
</details>

## Возможности

- Подписки и отдельные конфигурации, HWID, профили Happ, Incy и OptiRay/Keenetic.
- Избранное, поиск, сортировка, список и карточки серверов, TCP- и HTTP-проверки, автовыбор сервера.
- Установка и обновление ядер Xray и Hysteria, управление подключениями.
- Правила OptiRout и Xray: группы, сетевые интерфейсы, импорт/экспорт XLSX, GeoIP/GeoSite и проверка дублей.
- Управление DNS роутера, DNS-шаблонами и базами GeoIP/GeoSite.
- Управление состоянием маршрутизации и прокси, резервное копирование, восстановление и сброс настроек.
- Светлая и тёмная темы, мобильный интерфейс, HTTP Basic-аутентификация.

## Требования

Keenetic с установленной Entware и доступом к её консоли от root. Доступны пакеты ARM64 (`aarch64`) и MIPSel (`mipsle`, softfloat).

## Установка через Entware

Подключите репозиторий OptiRay (один раз) и установите пакет:

```sh
export PATH="/opt/bin:/opt/sbin:$PATH" &&
opkg update && opkg install curl ca-bundle wget-ssl &&
curl -fL --connect-timeout 10 --max-time 60 --retry 1 https://raw.githubusercontent.com/HOLLL-DZ/OptiRay/main/go-optiray/server-files/setup-repo.sh -o /tmp/setup-optiray-repo.sh &&
sh /tmp/setup-optiray-repo.sh &&
opkg update && opkg install optiray
```

После установки откройте ссылку, которую покажет установщик (например, `http://192.168.1.1:3883`). Ядра доступны в настройках OptiRay.

Если начальный `opkg update` зависает, сначала восстановите доступ к репозиториям Entware. Скрипт проверяет HTTPS и сохраняет резервные копии изменяемой конфигурации репозиториев.

### Обновление

```sh
opkg update && opkg upgrade optiray
```

Для устройств с малым накопителем (при наличии достаточной свободной ОЗУ):

```sh
opkg update && \
OPTIRAY_BACKUP_DIR=/tmp/optiray-opkg-state \
opkg -t /tmp --force-space upgrade optiray
```

При обновлении настройки сохраняются, а соединение может кратковременно прерваться. Резервные копии пакетного обновления по умолчанию хранятся в `/opt/tmp`.

### Удаление

```sh
opkg remove optiray
```

Полная очистка (предварительно сохраните резервную копию):

```sh
/opt/etc/optiray-go/uninstall.sh && opkg remove optiray
```

## Установка скриптом

Альтернативный вариант установки из [релиза 1.0.26](https://github.com/HOLLL-DZ/OptiRay/releases/tag/v1.0.26):

```sh
opkg update && opkg install curl ca-bundle &&
curl -fL https://github.com/HOLLL-DZ/OptiRay/releases/download/v1.0.26/install.sh \
  -o /tmp/install-optiray-go.sh &&
sh /tmp/install-optiray-go.sh https://github.com/HOLLL-DZ/OptiRay/releases/download/v1.0.26
```

Установщик выбирает архитектуру, проверяет SHA256 и запускает службу. Для перехода на установку через opkg используйте инструкцию выше. Перед миграцией сохраните резервную копию.

## Управление службой

```sh
/opt/etc/init.d/S99optiray-go start
/opt/etc/init.d/S99optiray-go stop
/opt/etc/init.d/S99optiray-go restart
/opt/etc/init.d/S99optiray-go status
```

Файлы программы находятся в `/opt/etc/optiray-go`. Удаление установки, выполненной скриптом: `sh /opt/etc/optiray-go/uninstall.sh`.

## Что важно знать

- Для некоторых сервисов подписок потребуется профиль Happ или Incy с HWID.
- TUIC и AnyTLS отображаются как неподдерживаемые протоколы.
- При сообщении об ошибке укажите архитектуру и версию прошивки. Не публикуйте ссылки подписок, пароли, HWID, ключи и резервные копии.

## Документация и поддержка

- [Сборка, установка и обновление](go-optiray/README.md)
- [История изменений](go-optiray/CHANGELOG.md)
- [Разработка веб-интерфейса](go-optiray/web/README.md)
- [Сообщение об уязвимости](SECURITY.md)
- [Сообщить об ошибке или предложить функцию](https://github.com/HOLLL-DZ/OptiRay/issues)

## Лицензия

OptiRay распространяется под [GNU GPL v3](LICENSE). OptiRout основан на [MagiTrickle](https://github.com/MagiTrickle/MagiTrickle). [Уведомление OptiRout](go-optiray/assets/NOTICE.optirout). Xray и Hysteria распространяются под собственными лицензиями.
