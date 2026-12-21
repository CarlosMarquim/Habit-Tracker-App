import { cx } from './classes'

interface ChipGroupBase {
  options: { value: string; label: string }[]
  disabled?: boolean
  label?: string
  className?: string
}
export type ChipGroupProps = ChipGroupBase &
  (
    | { multiple: true; value: string[]; onChange?: (value: string[]) => void }
    | { multiple?: false; value: string; onChange?: (value: string) => void }
  )

export function ChipGroup(props: ChipGroupProps) {
  const { options, disabled, label, className } = props
  const selected = props.multiple ? props.value : [props.value]

  function toggle(value: string) {
    if (props.multiple) {
      props.onChange?.(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value])
    } else {
      props.onChange?.(value)
    }
  }

  return (
    <div className={cx('lm-root lm-chips lm-chips--start', className)} role="group" aria-label={label}>
      {options.map((option) => {
        const on = selected.includes(option.value)
        return (
          <button key={option.value} type="button" aria-pressed={on} disabled={disabled} className={cx('lm-chipbtn', on && 'lm-chipbtn--on')} onClick={() => toggle(option.value)}>
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
