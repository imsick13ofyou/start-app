import type { SectionTest } from './assessment.ts'

/** Итоговые вопросы опираются на сведения существующих тем, без новых процедур. */
export const sectionTests: Record<string, SectionTest> = {
  first: {
    id: 'first-final',
    blockId: 'first',
    questions: [
      {
        id: 'first-schedule',
        type: 'single_choice',
        text: 'Перед занятиями нужно проверить время и место. С чего начать поиск актуальной информации?',
        options: [
          {
            id: 'portal',
            text: 'С официальной информации о студенческом портале и университетских сервисах',
          },
          {
            id: 'old',
            text: 'Со старой копии расписания, без проверки изменений',
          },
          { id: 'library', text: 'С библиотечного каталога' },
        ],
        correctOptionId: 'portal',
        explanation:
          'В теме расписания портал указан как точка входа. Сведения о занятиях могут изменяться.',
      },
      {
        id: 'first-actions',
        type: 'multiple_choice',
        text: 'Какие действия помогут освоиться в университетских сервисах? Выбери все подходящие.',
        options: [
          {
            id: 'contacts',
            text: 'Уточнить актуальные контакты студенческого офиса на официальном сайте',
          },
          {
            id: 'portal',
            text: 'Посмотреть сведения о входе и доступных сервисах на странице портала',
          },
          {
            id: 'old',
            text: 'Считать сохранённое расписание актуальным весь семестр',
          },
        ],
        correctOptionIds: ['contacts', 'portal'],
        explanation:
          'Официальные страницы помогают уточнить контакты и доступ к сервисам. Расписание нужно проверять на актуальность.',
      },
    ],
  },
  study: {
    id: 'study-final',
    blockId: 'study',
    questions: [
      {
        id: 'study-materials',
        type: 'single_choice',
        text: 'Нужно найти материалы и задания курса. С какой платформы начать?',
        options: [
          { id: 'moodle', text: 'LMS Moodle' },
          { id: 'housing', text: 'Информация об общежитиях' },
          { id: 'pass', text: 'Информация о студенческом билете и пропуске' },
        ],
        correctOptionId: 'moodle',
        explanation:
          'Преподаватели могут размещать материалы и задания в Moodle. Наличие конкретных материалов зависит от курса.',
      },
      {
        id: 'study-match',
        type: 'matching',
        text: 'Сопоставь запросы с подходящими учебными сервисами и направлениями помощи.',
        options: [
          { id: 'moodle', text: 'LMS Moodle' },
          { id: 'performance', text: 'Информация об успеваемости' },
          { id: 'curator', text: 'Куратор группы' },
        ],
        targets: [
          {
            id: 'materials',
            text: 'Найти материалы и задания курса',
            correctOptionId: 'moodle',
          },
          {
            id: 'results',
            text: 'Узнать, где доступны сведения о результатах обучения',
            correctOptionId: 'performance',
          },
          {
            id: 'orientation',
            text: 'Получить помощь в ориентации в учебной и студенческой жизни',
            correctOptionId: 'curator',
          },
        ],
        explanation:
          'Moodle связан с материалами курсов, успеваемость — с результатами обучения, куратор помогает группе ориентироваться в университетской жизни.',
      },
    ],
  },
  documents: {
    id: 'documents-final',
    blockId: 'documents',
    questions: [
      {
        id: 'documents-certificate',
        type: 'single_choice',
        text: 'Нужно подтвердить факт обучения. Где уточнить актуальный порядок получения справки?',
        options: [
          { id: 'schedule', text: 'В расписании занятий' },
          { id: 'certificate', text: 'На официальной странице о справках' },
          { id: 'library', text: 'В библиотечном каталоге' },
        ],
        correctOptionId: 'certificate',
        explanation:
          'Начни с официальной информации о справках. В теме также указан личный кабинет как направление поиска.',
      },
      {
        id: 'documents-support',
        type: 'multiple_choice',
        text: 'Что стоит уточнить на официальной странице о стипендиях и выплатах?',
        options: [
          { id: 'conditions', text: 'Условия назначения' },
          { id: 'programs', text: 'Актуальные программы поддержки' },
          { id: 'payments', text: 'Информацию о выплатах' },
          { id: 'room', text: 'Аудиторию следующего занятия' },
        ],
        correctOptionIds: ['conditions', 'programs', 'payments'],
        explanation:
          'Страница посвящена программам, условиям назначения и выплатам. Место занятия ищут в актуальном расписании.',
      },
    ],
  },
  campus: {
    id: 'campus-final',
    blockId: 'campus',
    questions: [
      {
        id: 'campus-wifi',
        type: 'multiple_choice',
        text: 'Что проверить в официальной инструкции перед подключением к университетскому Wi-Fi?',
        options: [
          { id: 'network', text: 'Названия сетей' },
          { id: 'auth', text: 'Способ авторизации' },
          { id: 'guide', text: 'Инструкции по подключению' },
          {
            id: 'guess',
            text: 'Достаточно выбрать любую сеть с похожим названием',
          },
        ],
        correctOptionIds: ['network', 'auth', 'guide'],
        explanation:
          'В теме Wi-Fi рекомендуется уточнить названия сетей, способ авторизации и инструкции на официальной странице.',
      },
      {
        id: 'campus-match',
        type: 'matching',
        text: 'Где искать информацию для этих задач?',
        options: [
          { id: 'wifi', text: 'Официальная информация о Wi-Fi' },
          { id: 'library', text: 'Библиотека' },
          { id: 'housing', text: 'Информация об общежитиях' },
        ],
        targets: [
          {
            id: 'book',
            text: 'Найти учебное издание или электронный ресурс',
            correctOptionId: 'library',
          },
          {
            id: 'living',
            text: 'Уточнить правила и условия проживания',
            correctOptionId: 'housing',
          },
          {
            id: 'connection',
            text: 'Найти инструкцию подключения к беспроводной сети',
            correctOptionId: 'wifi',
          },
        ],
        explanation:
          'Библиотека помогает искать издания, информация об общежитиях — условия проживания, страница Wi-Fi — порядок подключения.',
      },
    ],
  },
  life: {
    id: 'life-final',
    blockId: 'life',
    questions: [
      {
        id: 'life-support',
        type: 'single_choice',
        text: 'Хочется узнать о возможности обсудить адаптацию и стресс со специалистом. Какой раздел изучить?',
        options: [
          { id: 'support', text: 'Психологическая поддержка' },
          { id: 'pass', text: 'Студенческий билет и пропуск' },
          { id: 'wifi', text: 'Wi-Fi в университете' },
        ],
        correctOptionId: 'support',
        explanation:
          'Тема психологической поддержки направляет к информации о консультациях и обращении в службу.',
      },
      {
        id: 'life-resources',
        type: 'multiple_choice',
        text: 'Какие действия соответствуют темам этого раздела?',
        options: [
          {
            id: 'community',
            text: 'Изучить объединения и возможности участия на официальной странице',
          },
          {
            id: 'medical',
            text: 'Уточнить расположение и часы работы медпункта на сайте университета',
          },
          {
            id: 'same',
            text: 'Считать, что все службы работают по одному графику, без проверки',
          },
        ],
        correctOptionIds: ['community', 'medical'],
        explanation:
          'Объединения и медицинская помощь имеют свои официальные сведения. Условия и часы работы нужно уточнять.',
      },
    ],
  },
}
