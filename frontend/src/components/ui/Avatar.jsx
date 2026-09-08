// src/components/ui/Avatar.jsx
export default function Avatar({ name, size = 'md' }) {
  const sizes = { sm: 'h-6 w-6 text-xs', md: 'h-8 w-8 text-sm', lg: 'h-10 w-10 text-base' }
  const initials = name
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?'

  return (
    <div className={`flex ${sizes[size]} items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700`}>
      {initials}
    </div>
  )
}
