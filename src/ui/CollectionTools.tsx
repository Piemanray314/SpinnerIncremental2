import type { ReactNode, Dispatch, SetStateAction } from 'react'
import type { ItemType } from '../game/types'
import type { CollectionFilters } from './itemFilters'
import { nextCollectionSort } from './itemFilters'
import { ItemAttributeFilters, SubtypeFilter } from './ItemAttributeFilters'
const types: ('All Types' | ItemType)[] = ['All Types', 'Resource', 'Support', 'Modifier']
export function CollectionTools({
  filters,
  setFilters,
  qualities,
  purities,
  wheels = false,
  children,
}: {
  filters: CollectionFilters
  setFilters: Dispatch<SetStateAction<CollectionFilters>>
  qualities: readonly number[]
  purities: readonly number[]
  wheels?: boolean
  children?: ReactNode
}) {
  const {
    sort,
    descending,
    view = 'List',
    placement,
    type,
    quality,
    purity,
    condition,
    subtype,
  } = filters
  const change =
    <K extends keyof CollectionFilters>(key: K) =>
    (value: CollectionFilters[K]) =>
      setFilters((previous) => ({ ...previous, [key]: value }))
  return (
    <div className="list-tools">
      <div className="list-sort">
        <button onClick={() => setFilters((previous) => nextCollectionSort(previous, wheels))}>
          ☷ Sort: {sort}
        </button>
        <button
          aria-label="Toggle Sort Direction"
          onClick={() => change('descending')(!descending)}
        >
          {descending ? '↓ Descending' : '↑ Ascending'}
        </button>
        <button
          aria-label="Toggle Item View"
          aria-pressed={view === 'Grid'}
          onClick={() => change('view')(view === 'List' ? 'Grid' : 'List')}
        >
          {view} View
        </button>
      </div>
      <div className="list-filters">
        <button
          onClick={() =>
            change('placement')(
              placement === 'All Owned'
                ? 'Available'
                : placement === 'Available'
                  ? 'Equipped'
                  : 'All Owned',
            )
          }
        >
          ▽ {placement}
        </button>
        <button
          onClick={() =>
            setFilters((previous) => ({
              ...previous,
              type: types[(types.indexOf(type) + 1) % types.length],
              subtype: null,
            }))
          }
        >
          {type}
        </button>
        <SubtypeFilter type={type} value={subtype} change={change('subtype')} />
        <ItemAttributeFilters
          quality={quality}
          purity={purity}
          qualities={qualities}
          purities={purities}
          condition={condition}
          setCondition={change('condition')}
          setQuality={change('quality')}
          setPurity={change('purity')}
        />
      </div>
      {children}
    </div>
  )
}
