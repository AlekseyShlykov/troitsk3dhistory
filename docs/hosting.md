# Публикация игры

Для текущего проекта рекомендован **GitHub Pages для игры** и **Railway с постоянным томом для фото и комментариев**. Можно сначала опубликовать только прогулку.

## Игра на GitHub Pages

1. Откройте [Settings → Pages](https://github.com/AlekseyShlykov/troitsk3dhistory/settings/pages).
2. В разделе **Build and deployment → Source** выберите **GitHub Actions**. Сборка уже настроена в `.github/workflows/pages.yml`.
3. Откройте [Actions → Build and deploy Solnechnaya](https://github.com/AlekseyShlykov/troitsk3dhistory/actions/workflows/pages.yml), нажмите **Run workflow**, выберите ветку `main` и включите **Publish the tested build to GitHub Pages** (`publish`). Запустите процесс.
4. Дождитесь успешных заданий `build` и `deploy`. Ссылка появится в задании публикации и в Settings → Pages. При стандартном домене адрес будет **https://alekseyshlykov.github.io/troitsk3dhistory/**.

Обычный push сейчас запускает проверки и сборку. Для публикации обновлений нужно снова запустить workflow с `publish`: это существующий режим проекта. Загружать папку `dist` в Git не требуется. Обычный вход в игру открывает 2025 год; ссылки на сохранённые ракурсы сохраняют свой период.

[Инструкция GitHub по источнику публикации](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Общие фотографии и комментарии

GitHub Pages раздаёт статические файлы. Для кнопок **E** и **F** нужен отдельный API; сервер уже находится в этом репозитории. Без него прогулка работает, но публикация фото/комментариев недоступна.

В Railway подключите этот же GitHub-репозиторий к новому сервису:

- Корень сборки — корень репозитория.
- Переменная `RAILWAY_DOCKERFILE_PATH=server/Dockerfile` выбирает подготовленный Dockerfile. Он запускает только API, отдельно от сайта. [Настройка Dockerfile в Railway](https://docs.railway.com/builds/dockerfiles).
- Подключите **Volume** в `/data` и оставьте один экземпляр сервиса.
- Задайте `NODE_ENV=production`, `COMMENTS_DB_PATH=/data/comments.sqlite` и `COMMENTS_ALLOWED_ORIGINS=https://alekseyshlykov.github.io`. В origin нет пути `/troitsk3dhistory/` и завершающего слеша. При собственном домене используйте его origin.
- Создайте публичный HTTPS-домен сервиса. Healthcheck: `/api/comments/health`.

Dockerfile уже задаёт порт `8787`; публичный домен должен направляться на порт, который слушает сервис. Если Railway передаёт `PORT`, сервер использует его автоматически.

Затем в GitHub откройте **Settings → Secrets and variables → Actions → Variables**, создайте переменные репозитория:

| Имя | Значение |
|---|---|
| `COMMENTS_API_URL` | `https://домен-api/api/comments` |
| `PHOTOS_API_URL` | `https://домен-api/api/photos` |

Повторите публикацию Pages: адреса встраиваются во время сборки. Это публичные URL, не пароли. Проверьте в двух браузерах, что опубликованный комментарий и фото доступны обоим. Старые фото из localhost не переносятся автоматически: их база находится в `.local/comments.sqlite`. При необходимости перенесите её на сервер с согласованной резервной копией; работающую SQLite нужно копировать через backup API.

Фото, игровые скриншоты, ракурсы и комментарии сохраняются в SQLite на томе `/data`. Настройте резервные копии тома/базы. Не заменяйте его временной файловой системой контейнера. [Постоянные тома Railway](https://docs.railway.com/volumes).

Railway Hobby стоит от **$5/месяц** с включённым использованием на эту сумму; превышение оплачивается отдельно. Проверяйте [текущие тарифы](https://docs.railway.com/pricing/plans) перед подключением. Публикация сайта и создание платного сервиса этой инструкцией не выполняются.

Подробности сервера и экспорта фото: [комментарии](comments.md), [фото](photos.md).

Предложения 3D-моделей домов используют этот же API и том: [инструкция](models.md). Endpoint автоматически выводится из `COMMENTS_API_URL`; необязательная переменная репозитория `MODEL_SUGGESTIONS_API_URL` переопределяет его. Для скачивания владельцем используется существующий `MAP_SUGGESTIONS_KEY` или серверный `MODEL_SUGGESTIONS_KEY`; новый ключ не нужен при уже настроенных предложениях карты.
