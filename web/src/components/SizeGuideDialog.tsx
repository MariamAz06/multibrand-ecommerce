import { useTranslation } from 'react-i18next'
import {
  SIZE_GUIDES,
  matchesSizeRow,
  sizeGuideFor,
  sizeGuideTabs,
  type SizeGuideKey,
  type SizeGuideTable,
} from '../lib/sizeGuide'
import type { Genre, ProductType } from '../types'
import { Dialog, Tabs, TabsList, TabsPanel, TabsTrigger } from './ui'

function GuideTable({
  guide,
  table,
  selectedSize,
}: {
  guide: SizeGuideKey
  table: SizeGuideTable
  selectedSize?: string
}) {
  const { t } = useTranslation()
  return (
    <>
      <div className="size-guide__scroll">
        <table className="size-guide__table">
          <caption className="sr-only">{t(`sizeGuide.tabs.${guide}`)}</caption>
          <thead>
            <tr>
              {table.columns.map((col) => (
                <th key={col} scope="col">
                  {t(`sizeGuide.cols.${col}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => {
              const mine = matchesSizeRow(table, row, selectedSize)
              return (
                <tr key={row[0]} className={mine ? 'is-selected' : undefined}>
                  {row.map((cell, i) => {
                    const col = table.columns[i]
                    const value =
                      col === 'age' ? t('sizeGuide.years', { count: Number(cell) }) : cell
                    const content =
                      col === 'age' ? value : <span dir="ltr">{value}</span>
                    return i === 0 ? (
                      <th key={col} scope="row">
                        {content}
                        {mine ? (
                          <span className="sr-only"> ({t('sizeGuide.selected')})</span>
                        ) : null}
                      </th>
                    ) : (
                      <td key={col}>{content}</td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <ul className="size-guide__tips">
        {table.tips.map((tip) => (
          <li key={tip}>
            <strong>{t(`sizeGuide.cols.${tip}`)}</strong> — {t(`sizeGuide.howTo.${tip}`)}
          </li>
        ))}
      </ul>
    </>
  )
}

export function SizeGuideDialog({
  open,
  onClose,
  genre,
  type,
  selectedSize,
}: {
  open: boolean
  onClose: () => void
  genre: Genre
  type: ProductType
  selectedSize?: string
}) {
  const { t } = useTranslation()
  const current = sizeGuideFor(genre, type)

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('sizeGuide.title')}
      size="lg"
      closeLabel={t('sizeGuide.close')}
    >
      <p className="size-guide__intro">{t('sizeGuide.intro')}</p>
      <Tabs defaultValue={current} className="size-guide">
        <TabsList aria-label={t('sizeGuide.title')}>
          {sizeGuideTabs(type).map((key) => (
            <TabsTrigger key={key} value={key}>
              {t(`sizeGuide.tabs.${key}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {sizeGuideTabs(type).map((key) => (
          <TabsPanel key={key} value={key} tabIndex={0}>
            <GuideTable
              guide={key}
              table={SIZE_GUIDES[key]}
              selectedSize={key === current ? selectedSize : undefined}
            />
          </TabsPanel>
        ))}
      </Tabs>
    </Dialog>
  )
}
