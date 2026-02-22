'use client'

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { callAIAgent, type AIAgentResponse } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { FiChevronLeft, FiChevronRight, FiDownload, FiRefreshCw, FiEye, FiEyeOff, FiCheck, FiX, FiLoader, FiShield, FiTrendingUp, FiZap, FiGrid, FiFileText, FiSettings, FiChevronDown, FiChevronUp } from 'react-icons/fi'
import { HiOutlineSparkles, HiOutlinePresentationChartBar } from 'react-icons/hi'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

// --- Types ---
interface Slide {
  slide_number: number
  section: string
  title: string
  content: string
  bullet_points: string[]
  speaker_notes: string
  visual_suggestion?: string
}

// --- Safe JSON parser ---
function safeParseJson(value: any): any {
  if (!value) return null
  if (Array.isArray(value)) return value
  if (typeof value === 'object' && !(value instanceof String)) {
    if (value.success === false) return null
    return value
  }
  if (typeof value === 'string') {
    try {
      const parsed = parseLLMJson(value)
      if (parsed && typeof parsed === 'object' && parsed.success === false) return null
      return parsed
    } catch {
      try { return JSON.parse(value) } catch { return null }
    }
  }
  return null
}

// --- Markdown renderer ---
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// --- ErrorBoundary ---
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Sample Data ---
const SAMPLE_SLIDES: Slide[] = [
  {
    slide_number: 1,
    section: 'Introduction',
    title: 'YieldLoop: The Future of DeFi Yield Optimization',
    content: 'YieldLoop is a next-generation decentralized finance protocol that automates yield farming across multiple chains, delivering consistent returns with institutional-grade security.',
    bullet_points: ['Multi-chain yield optimization', 'Institutional-grade security architecture', 'NFT-gated premium tiers', 'Automated compounding engine'],
    speaker_notes: 'Open with the vision. Emphasize that YieldLoop solves the fragmentation problem in DeFi yield farming.',
    visual_suggestion: 'Full-screen hero with animated yield flow diagram',
  },
  {
    slide_number: 2,
    section: 'Problem',
    title: 'The DeFi Yield Problem',
    content: 'Retail and institutional investors face fragmented yield opportunities, high gas costs, impermanent loss risks, and complex multi-protocol management that requires constant monitoring.',
    bullet_points: ['$47B locked in underperforming yield strategies', 'Average user loses 23% to gas and timing', 'No unified dashboard for cross-chain yields', '67% of DeFi users abandon within 90 days'],
    speaker_notes: 'Use these statistics to create urgency. The market is massive but the UX is broken.',
    visual_suggestion: 'Split screen: chaotic DeFi dashboard vs clean YieldLoop interface',
  },
  {
    slide_number: 3,
    section: 'Solution',
    title: 'Automated Yield Optimization Engine',
    content: 'YieldLoop aggregates yield opportunities across 12+ chains, automatically rebalances positions, and compounds returns with a single deposit action.',
    bullet_points: ['One-click deposit across all supported chains', 'AI-driven yield strategy selection', 'Auto-compounding every 4 hours', 'Gas-optimized batch transactions'],
    speaker_notes: 'This is the core value proposition. Demonstrate simplicity.',
    visual_suggestion: 'Product demo screenshot showing the deposit flow',
  },
  {
    slide_number: 4,
    section: 'Security',
    title: 'Institutional-Grade Security Architecture',
    content: 'Built with a defense-in-depth security model including multi-sig treasury, time-locked upgrades, real-time monitoring, and insurance coverage.',
    bullet_points: ['3-of-5 multi-sig treasury management', 'Audited by Certik, Trail of Bits, OpenZeppelin', '48-hour time-lock on all protocol upgrades', '$50M insurance coverage via Nexus Mutual'],
    speaker_notes: 'Security is the #1 concern for institutional investors. Lead with audit pedigree.',
    visual_suggestion: 'Security architecture diagram with audit badges',
  },
  {
    slide_number: 5,
    section: 'Tokenomics',
    title: 'YLOOP Token Economics',
    content: 'The YLOOP token powers governance, fee sharing, and premium feature access with a deflationary burn mechanism tied to protocol revenue.',
    bullet_points: ['Total Supply: 100M YLOOP', '30% Community rewards, 20% Team (4yr vest)', '2% quarterly burn from protocol fees', 'Staking APY: 12-18% in protocol fees'],
    speaker_notes: 'Emphasize the deflationary mechanism and real yield (not inflationary rewards).',
    visual_suggestion: 'Tokenomics pie chart with vesting schedule timeline',
  },
]

// --- Constants ---
const MANAGER_AGENT_ID = '699a4c2730701b2ab68f9c5c'

const EMPHASIS_AREA_CONFIG = [
  { key: 'security', label: 'Security & Risk Controls', icon: FiShield },
  { key: 'earningPotential', label: 'Earning Potential', icon: FiTrendingUp },
  { key: 'easeOfUse', label: 'Ease of Use', icon: FiZap },
  { key: 'innovation', label: 'Innovation & Differentiation', icon: HiOutlineSparkles },
  { key: 'transparency', label: 'Transparency & Trust', icon: FiEye },
  { key: 'nftBenefits', label: 'NFT Benefits', icon: FiGrid },
] as const

const PROGRESS_MESSAGES = [
  'Extracting ecosystem data from whitepaper...',
  'Analyzing tokenomics and security architecture...',
  'Crafting persuasive FOMO-driven narrative...',
  'Tailoring content for your audience...',
  'Structuring slide-by-slide presentation...',
  'Assembling final pitch deck...',
]

const EMPHASIS_LABELS: Record<string, string> = {
  security: 'Security & Risk Controls',
  earningPotential: 'Earning Potential & Yield Mechanics',
  easeOfUse: 'Ease of Use & User Experience',
  innovation: 'Innovation & Differentiation',
  transparency: 'Transparency & Trust',
  nftBenefits: 'NFT Benefits & Utility',
}

// --- Sub-components ---

function StickyHeader({
  deckTitle,
  hasSlides,
  showSpeakerNotes,
  onToggleSpeakerNotes,
  onDownload,
  downloadStatus,
  activeAgentId,
}: {
  deckTitle: string
  hasSlides: boolean
  showSpeakerNotes: boolean
  onToggleSpeakerNotes: () => void
  onDownload: () => void
  downloadStatus: string | null
  activeAgentId: string | null
}) {
  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
            <HiOutlinePresentationChartBar className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-base font-bold text-foreground leading-tight">YieldLoop Pitch Deck Generator</h1>
            {deckTitle && hasSlides && (
              <p className="text-xs text-muted-foreground truncate max-w-[200px] sm:max-w-[300px]">{deckTitle}</p>
            )}
          </div>
          {activeAgentId && (
            <Badge variant="secondary" className="ml-2 text-xs gap-1">
              <FiLoader className="w-3 h-3 animate-spin" />
              Processing
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {hasSlides && (
            <>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="outline" size="sm" onClick={onToggleSpeakerNotes} className="gap-1.5 text-xs">
                      {showSpeakerNotes ? <FiEyeOff className="w-3.5 h-3.5" /> : <FiEye className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">Speaker Notes</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{showSpeakerNotes ? 'Hide' : 'Show'} Speaker Notes</TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <Button size="sm" onClick={onDownload} className="gap-1.5 text-xs">
                <FiDownload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Download PDF</span>
              </Button>
            </>
          )}
          {downloadStatus && (
            <span className="text-xs text-muted-foreground">{downloadStatus}</span>
          )}
        </div>
      </div>
    </header>
  )
}

function ConfigPanel({
  emphasisAreas,
  onToggleEmphasis,
  audienceTone,
  onAudienceToneChange,
  customNotes,
  onCustomNotesChange,
  onGenerate,
  isGenerating,
  configCollapsed,
  onToggleCollapse,
  useSample,
  onToggleSample,
}: {
  emphasisAreas: Record<string, boolean>
  onToggleEmphasis: (key: string) => void
  audienceTone: number[]
  onAudienceToneChange: (val: number[]) => void
  customNotes: string
  onCustomNotesChange: (val: string) => void
  onGenerate: () => void
  isGenerating: boolean
  configCollapsed: boolean
  onToggleCollapse: () => void
  useSample: boolean
  onToggleSample: () => void
}) {
  const toneLabel = useMemo(() => {
    const v = audienceTone[0] ?? 50
    if (v <= 25) return 'Investor Focus'
    if (v <= 75) return 'Balanced'
    return 'Consumer Focus'
  }, [audienceTone])

  const activeCount = useMemo(() => Object.values(emphasisAreas).filter(Boolean).length, [emphasisAreas])

  return (
    <div className={`transition-all duration-300 ${configCollapsed ? 'w-0 overflow-hidden opacity-0 p-0' : 'w-full lg:w-80 flex-shrink-0'}`}>
      <Card className="bg-card shadow-md border-border sticky top-20">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FiSettings className="w-4 h-4 text-primary" />
              <CardTitle className="text-sm font-semibold">Configuration</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch id="sample-toggle" checked={useSample} onCheckedChange={onToggleSample} />
            </div>
          </div>
          <CardDescription className="text-xs">Customize your pitch deck emphasis and tone</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Emphasis Areas */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Emphasis Areas</Label>
              <Badge variant="secondary" className="text-xs">{activeCount}/6</Badge>
            </div>
            <div className="space-y-2.5">
              {EMPHASIS_AREA_CONFIG.map(({ key, label, icon: Icon }) => (
                <div key={key} className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-secondary/50 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-primary" />
                    <Label htmlFor={`emphasis-${key}`} className="text-sm cursor-pointer">{label}</Label>
                  </div>
                  <Switch id={`emphasis-${key}`} checked={emphasisAreas[key] ?? false} onCheckedChange={() => onToggleEmphasis(key)} />
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Audience Tone */}
          <div>
            <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-3 block">Audience Tone</Label>
            <Slider value={audienceTone} onValueChange={onAudienceToneChange} max={100} step={1} className="mb-2" />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Investor</span>
              <Badge variant="outline" className="text-xs">{toneLabel}</Badge>
              <span>Consumer</span>
            </div>
          </div>

          <Separator />

          {/* Custom Notes */}
          <div>
            <Label htmlFor="custom-notes" className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2 block">Custom Talking Points</Label>
            <Textarea
              id="custom-notes"
              placeholder="Add specific points, data, or themes you want included..."
              value={customNotes}
              onChange={(e) => onCustomNotesChange(e.target.value)}
              rows={3}
              className="text-sm resize-none"
            />
          </div>

          {/* Generate Button */}
          <Button onClick={onGenerate} disabled={isGenerating || activeCount === 0} className="w-full gap-2 font-semibold">
            {isGenerating ? (
              <>
                <FiLoader className="w-4 h-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <HiOutlineSparkles className="w-4 h-4" />
                Generate Pitch Deck
              </>
            )}
          </Button>
          {activeCount === 0 && (
            <p className="text-xs text-destructive text-center">Enable at least one emphasis area</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex items-center justify-center min-h-[500px]">
      <Card className="max-w-lg w-full border-dashed border-2 border-border bg-card/50">
        <CardContent className="flex flex-col items-center text-center py-12 px-8">
          <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-5">
            <HiOutlinePresentationChartBar className="w-8 h-8 text-muted-foreground" />
          </div>
          <h2 className="text-lg font-semibold text-foreground mb-2">Configure your deck and hit Generate</h2>
          <p className="text-sm text-muted-foreground mb-6">Your AI-powered pitch deck will appear here</p>
          <div className="text-left w-full max-w-sm space-y-2.5">
            {[
              'Ecosystem research from YieldLoop whitepaper',
              'Persuasive FOMO-driven investor narrative',
              'Structured slide-by-slide presentation',
              'Speaker notes for every slide',
              'Downloadable PDF export',
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <FiCheck className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <span className="text-sm text-foreground">{item}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function LoadingState({
  progress,
  message,
}: {
  progress: number
  message: string
}) {
  return (
    <div className="flex items-center justify-center min-h-[500px]">
      <Card className="max-w-md w-full bg-card shadow-lg">
        <CardContent className="py-12 px-8">
          <div className="flex flex-col items-center text-center">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
              <FiLoader className="w-7 h-7 text-primary animate-spin" />
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-2">Building Your Pitch Deck</h2>
            <p className="text-sm text-muted-foreground mb-6">Three AI agents are collaborating to craft your presentation</p>
            <Progress value={progress} className="w-full mb-4" />
            <p className="text-xs text-muted-foreground min-h-[20px] transition-all duration-300">{message}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function SlideView({
  slide,
  showSpeakerNotes,
  isRegenerating,
  onRegenerate,
}: {
  slide: Slide
  showSpeakerNotes: boolean
  isRegenerating: boolean
  onRegenerate: () => void
}) {
  const [localNotesOpen, setLocalNotesOpen] = useState(false)
  const notesVisible = showSpeakerNotes || localNotesOpen

  const bulletPoints = useMemo(() => {
    if (Array.isArray(slide?.bullet_points)) return slide.bullet_points
    const parsed = safeParseJson(slide?.bullet_points)
    if (Array.isArray(parsed)) return parsed
    return []
  }, [slide?.bullet_points])

  return (
    <div className="relative">
      {isRegenerating && (
        <div className="absolute inset-0 z-10 bg-card/80 backdrop-blur-sm rounded-xl flex items-center justify-center">
          <div className="flex flex-col items-center gap-2">
            <FiLoader className="w-6 h-6 text-primary animate-spin" />
            <span className="text-sm text-muted-foreground">Regenerating slide...</span>
          </div>
        </div>
      )}
      <Card className="bg-card shadow-lg overflow-hidden min-h-[480px] flex flex-col">
        {/* Gradient top bar */}
        <div className="h-1.5 bg-gradient-to-r from-primary to-accent" />
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="text-xs font-mono">Slide {slide?.slide_number ?? '?'}</Badge>
            {slide?.section && (
              <Badge variant="outline" className="text-xs text-muted-foreground">{slide.section}</Badge>
            )}
          </div>
          <CardTitle className="text-xl mt-2 leading-tight">{slide?.title ?? 'Untitled Slide'}</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col gap-4">
          {/* Content */}
          {slide?.content && (
            <div className="text-sm text-foreground/90 leading-relaxed">
              {renderMarkdown(slide.content)}
            </div>
          )}

          {/* Bullet Points */}
          {bulletPoints.length > 0 && (
            <ul className="space-y-2 mt-1">
              {bulletPoints.map((point, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary mt-2 flex-shrink-0" />
                  <span>{typeof point === 'string' ? point : String(point)}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Visual Suggestion */}
          {slide?.visual_suggestion && (
            <div className="mt-auto pt-3 border-t border-border/50">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <FiFileText className="w-3 h-3" />
                <span className="font-medium">Visual:</span>
                <span>{slide.visual_suggestion}</span>
              </div>
            </div>
          )}

          {/* Speaker Notes */}
          {slide?.speaker_notes && (
            <div className="mt-2">
              <button
                onClick={() => setLocalNotesOpen(prev => !prev)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                {notesVisible ? <FiChevronUp className="w-3.5 h-3.5" /> : <FiChevronDown className="w-3.5 h-3.5" />}
                <span className="font-medium">Speaker Notes</span>
              </button>
              {notesVisible && (
                <div className="mt-2 p-3 bg-secondary/50 rounded-lg text-xs text-muted-foreground leading-relaxed">
                  {renderMarkdown(slide.speaker_notes)}
                </div>
              )}
            </div>
          )}
        </CardContent>
        {/* Regenerate */}
        <div className="px-6 pb-4">
          <Button variant="outline" size="sm" onClick={onRegenerate} disabled={isRegenerating} className="gap-1.5 text-xs w-full">
            <FiRefreshCw className="w-3.5 h-3.5" />
            Regenerate This Slide
          </Button>
        </div>
      </Card>
    </div>
  )
}

function ThumbnailStrip({
  slides,
  currentIndex,
  onSelect,
}: {
  slides: Slide[]
  currentIndex: number
  onSelect: (index: number) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      const activeThumb = scrollRef.current.children[currentIndex] as HTMLElement | undefined
      if (activeThumb) {
        activeThumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
      }
    }
  }, [currentIndex])

  return (
    <div className="mt-4">
      <div ref={scrollRef} className="flex gap-2 overflow-x-auto pb-2 px-1 scrollbar-thin">
        {slides.map((slide, idx) => (
          <button
            key={idx}
            onClick={() => onSelect(idx)}
            className={`flex-shrink-0 w-28 h-16 rounded-lg border-2 transition-all duration-200 p-2 text-left hover:shadow-md ${idx === currentIndex ? 'border-primary bg-primary/5 shadow-md ring-1 ring-primary/30' : 'border-border bg-card hover:border-primary/40'}`}
          >
            <p className="text-[9px] font-semibold text-foreground truncate leading-tight">{slide?.title ?? `Slide ${idx + 1}`}</p>
            <p className="text-[8px] text-muted-foreground mt-0.5 truncate">{slide?.section ?? ''}</p>
          </button>
        ))}
      </div>
    </div>
  )
}

function AgentInfoSection({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: '699a4c2730701b2ab68f9c5c', name: 'Pitch Deck Coordinator', purpose: 'Orchestrates deck generation workflow' },
    { id: '699a4bf330701b2ab68f9c5a', name: 'Ecosystem Research Agent', purpose: 'Extracts data from YieldLoop whitepaper' },
    { id: '699a4c12806e906f9a18ad19', name: 'Persuasive Narrative Agent', purpose: 'Crafts FOMO-driven investor copy' },
    { id: '699a4c122248bbbc86582b65', name: 'Deck Structure Agent', purpose: 'Assembles slide-by-slide structure' },
  ]

  return (
    <Card className="bg-card border-border">
      <CardHeader className="py-3 px-4">
        <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Agent Pipeline</CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-3 pt-0">
        <div className="space-y-1.5">
          {agents.map((agent) => (
            <div key={agent.id} className="flex items-center gap-2 py-1">
              <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-primary animate-pulse' : 'bg-muted-foreground/30'}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-foreground truncate">{agent.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{agent.purpose}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// --- Main Page ---
export default function Page() {
  // Config state
  const [emphasisAreas, setEmphasisAreas] = useState<Record<string, boolean>>({
    security: true,
    earningPotential: true,
    easeOfUse: true,
    innovation: true,
    transparency: true,
    nftBenefits: true,
  })
  const [audienceTone, setAudienceTone] = useState<number[]>([50])
  const [customNotes, setCustomNotes] = useState('')
  const [useSample, setUseSample] = useState(false)

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationProgress, setGenerationProgress] = useState(0)
  const [progressMessage, setProgressMessage] = useState('')
  const [generationError, setGenerationError] = useState<string | null>(null)

  // Slides state
  const [slides, setSlides] = useState<Slide[]>([])
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0)
  const [showSpeakerNotes, setShowSpeakerNotes] = useState(false)
  const [regeneratingSlide, setRegeneratingSlide] = useState<number | null>(null)

  // Results state
  const [agentResult, setAgentResult] = useState<AIAgentResponse | null>(null)
  const [deckTitle, setDeckTitle] = useState('')
  const [configCollapsed, setConfigCollapsed] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null)

  // Refs for cleanup
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Audience tone label
  const getAudienceToneLabel = useCallback((value: number): string => {
    if (value <= 25) return 'Investor Focus'
    if (value <= 75) return 'Balanced'
    return 'Consumer Focus'
  }, [])

  // Displayed slides (sample or real)
  const displayedSlides = useMemo(() => {
    if (useSample && slides.length === 0) return SAMPLE_SLIDES
    return slides
  }, [useSample, slides])

  const hasSlides = displayedSlides.length > 0

  // Current slide
  const currentSlide = useMemo(() => {
    if (!hasSlides) return null
    const idx = Math.min(currentSlideIndex, displayedSlides.length - 1)
    return displayedSlides[idx] ?? null
  }, [displayedSlides, currentSlideIndex, hasSlides])

  // Toggle emphasis area
  const handleToggleEmphasis = useCallback((key: string) => {
    setEmphasisAreas(prev => ({ ...prev, [key]: !prev[key] }))
  }, [])

  // Toggle sample
  const handleToggleSample = useCallback(() => {
    setUseSample(prev => !prev)
  }, [])

  // Generate deck
  const generateDeck = useCallback(async () => {
    setIsGenerating(true)
    setGenerationError(null)
    setGenerationProgress(0)
    setSlides([])
    setActiveAgentId(MANAGER_AGENT_ID)
    setDownloadStatus(null)

    let msgIndex = 0
    setProgressMessage(PROGRESS_MESSAGES[0] ?? '')
    progressIntervalRef.current = setInterval(() => {
      msgIndex = (msgIndex + 1) % PROGRESS_MESSAGES.length
      setProgressMessage(PROGRESS_MESSAGES[msgIndex] ?? '')
      setGenerationProgress(prev => Math.min(prev + 8, 90))
    }, 4000)

    const activeAreas = Object.entries(emphasisAreas)
      .filter(([, active]) => active)
      .map(([key]) => EMPHASIS_LABELS[key] || key)

    const toneLabel = getAudienceToneLabel(audienceTone[0] ?? 50)

    const message = `Generate a comprehensive investor pitch deck for YieldLoop with the following configuration:

EMPHASIS AREAS (include detailed slides for each): ${activeAreas.join(', ')}

AUDIENCE TONE: ${toneLabel}

${customNotes ? `CUSTOM TALKING POINTS: ${customNotes}` : ''}

Requirements:
- Create 15-20 slides covering all emphasis areas
- Include title slide, problem statement, solution overview, and call-to-action
- Always include redemption process and claims workflow slides
- Include tokenomics overview and market opportunity
- Each slide must have: slide_number, section, title, content, bullet_points (array of strings), speaker_notes, visual_suggestion
- Make it FOMO-inducing and compelling
- Return the slides as a JSON array in the "slides" field`

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID)

      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
        progressIntervalRef.current = null
      }
      setGenerationProgress(100)
      setAgentResult(result)

      if (result.success && result?.response?.result) {
        const responseResult = result.response.result
        setDeckTitle(responseResult?.deck_title || 'YieldLoop Investor Pitch Deck')

        let parsedSlides = safeParseJson(responseResult?.slides)
        if (Array.isArray(parsedSlides)) {
          const formattedSlides: Slide[] = parsedSlides.map((slide: any, idx: number) => ({
            slide_number: slide?.slide_number || idx + 1,
            section: slide?.section || '',
            title: slide?.title || `Slide ${idx + 1}`,
            content: slide?.content || '',
            bullet_points: Array.isArray(slide?.bullet_points)
              ? slide.bullet_points
              : (() => {
                  const bp = safeParseJson(slide?.bullet_points)
                  return Array.isArray(bp) ? bp : []
                })(),
            speaker_notes: slide?.speaker_notes || '',
            visual_suggestion: slide?.visual_suggestion || '',
          }))
          setSlides(formattedSlides)
          setCurrentSlideIndex(0)
          setConfigCollapsed(true)
          setUseSample(false)
        } else {
          setGenerationError('Could not parse slides from the response. The agent may have returned an unexpected format. Please try again.')
        }
      } else {
        setGenerationError(result?.error || 'Generation failed. Please try again.')
      }
    } catch (err) {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
        progressIntervalRef.current = null
      }
      setGenerationError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setIsGenerating(false)
      setActiveAgentId(null)
    }
  }, [emphasisAreas, audienceTone, customNotes, getAudienceToneLabel])

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current)
      }
    }
  }, [])

  // Regenerate a single slide
  const handleRegenerateSlide = useCallback(async (slideIndex: number) => {
    const slide = displayedSlides[slideIndex]
    if (!slide) return

    setRegeneratingSlide(slideIndex)
    setActiveAgentId(MANAGER_AGENT_ID)

    const activeAreas = Object.entries(emphasisAreas)
      .filter(([, active]) => active)
      .map(([key]) => EMPHASIS_LABELS[key] || key)

    const toneLabel = getAudienceToneLabel(audienceTone[0] ?? 50)

    const message = `Regenerate slide ${slide.slide_number} titled "${slide.title}" for the YieldLoop pitch deck. Active emphasis areas: ${activeAreas.join(', ')}. Audience tone: ${toneLabel}. Keep the same section but improve the content, make it more compelling. Return ONLY this single slide as JSON with fields: slide_number, section, title, content, bullet_points (array of strings), speaker_notes.`

    try {
      const result = await callAIAgent(message, MANAGER_AGENT_ID)

      if (result.success && result?.response?.result) {
        const responseResult = result.response.result
        let parsedSlide = safeParseJson(responseResult?.slides) || safeParseJson(responseResult)

        // Could be a single object or an array with one element
        let newSlideData: any = null
        if (Array.isArray(parsedSlide) && parsedSlide.length > 0) {
          newSlideData = parsedSlide[0]
        } else if (parsedSlide && typeof parsedSlide === 'object' && !Array.isArray(parsedSlide)) {
          // Check if it has slide fields
          if (parsedSlide?.title || parsedSlide?.slide_number || parsedSlide?.content) {
            newSlideData = parsedSlide
          }
        }

        if (newSlideData) {
          const updatedSlide: Slide = {
            slide_number: newSlideData?.slide_number || slide.slide_number,
            section: newSlideData?.section || slide.section,
            title: newSlideData?.title || slide.title,
            content: newSlideData?.content || slide.content,
            bullet_points: Array.isArray(newSlideData?.bullet_points)
              ? newSlideData.bullet_points
              : (() => {
                  const bp = safeParseJson(newSlideData?.bullet_points)
                  return Array.isArray(bp) ? bp : slide.bullet_points
                })(),
            speaker_notes: newSlideData?.speaker_notes || slide.speaker_notes,
            visual_suggestion: newSlideData?.visual_suggestion || slide.visual_suggestion || '',
          }
          setSlides(prev => prev.map((s, i) => (i === slideIndex ? updatedSlide : s)))
        }
      }
    } catch {
      // Silent fail for regeneration
    } finally {
      setRegeneratingSlide(null)
      setActiveAgentId(null)
    }
  }, [displayedSlides, emphasisAreas, audienceTone, getAudienceToneLabel])

  // Download PDF
  const handleDownload = useCallback(() => {
    const artifactFiles = agentResult?.module_outputs?.artifact_files
    if (Array.isArray(artifactFiles) && artifactFiles.length > 0) {
      const pdfFile = artifactFiles.find((f: any) => f?.file_url)
      if (pdfFile?.file_url) {
        window.open(pdfFile.file_url, '_blank')
        setDownloadStatus(null)
        return
      }
    }
    setDownloadStatus('PDF not available yet. Try regenerating the deck.')
    setTimeout(() => setDownloadStatus(null), 5000)
  }, [agentResult])

  // Navigate slides
  const goToPrevSlide = useCallback(() => {
    setCurrentSlideIndex(prev => Math.max(0, prev - 1))
  }, [])

  const goToNextSlide = useCallback(() => {
    setCurrentSlideIndex(prev => Math.min(displayedSlides.length - 1, prev + 1))
  }, [displayedSlides.length])

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goToPrevSlide()
      if (e.key === 'ArrowRight') goToNextSlide()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [goToPrevSlide, goToNextSlide])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground">
        <StickyHeader
          deckTitle={deckTitle}
          hasSlides={hasSlides}
          showSpeakerNotes={showSpeakerNotes}
          onToggleSpeakerNotes={() => setShowSpeakerNotes(prev => !prev)}
          onDownload={handleDownload}
          downloadStatus={downloadStatus}
          activeAgentId={activeAgentId}
        />

        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* Config Panel */}
            <ConfigPanel
              emphasisAreas={emphasisAreas}
              onToggleEmphasis={handleToggleEmphasis}
              audienceTone={audienceTone}
              onAudienceToneChange={setAudienceTone}
              customNotes={customNotes}
              onCustomNotesChange={setCustomNotes}
              onGenerate={generateDeck}
              isGenerating={isGenerating}
              configCollapsed={configCollapsed}
              onToggleCollapse={() => setConfigCollapsed(prev => !prev)}
              useSample={useSample}
              onToggleSample={handleToggleSample}
            />

            {/* Collapse toggle button when config is collapsed */}
            {configCollapsed && (
              <div className="flex-shrink-0">
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="outline" size="sm" onClick={() => setConfigCollapsed(false)} className="gap-1.5 text-xs">
                        <FiSettings className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Config</span>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Show configuration panel</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            )}

            {/* Main Content */}
            <div className="flex-1 min-w-0">
              {/* Error message */}
              {generationError && (
                <Card className="mb-4 border-destructive bg-destructive/5">
                  <CardContent className="py-3 px-4 flex items-center gap-3">
                    <FiX className="w-4 h-4 text-destructive flex-shrink-0" />
                    <p className="text-sm text-destructive flex-1">{generationError}</p>
                    <Button variant="outline" size="sm" onClick={() => setGenerationError(null)} className="text-xs flex-shrink-0">
                      Dismiss
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* States */}
              {isGenerating ? (
                <LoadingState progress={generationProgress} message={progressMessage} />
              ) : !hasSlides ? (
                <EmptyState />
              ) : (
                <>
                  {/* Deck metadata */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-foreground">{deckTitle || 'Pitch Deck'}</h2>
                      <p className="text-xs text-muted-foreground">{displayedSlides.length} slides{useSample && slides.length === 0 ? ' (sample data)' : ''}</p>
                    </div>
                    {/* Navigation controls */}
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={goToPrevSlide} disabled={currentSlideIndex === 0} className="p-2">
                        <FiChevronLeft className="w-4 h-4" />
                      </Button>
                      <span className="text-sm text-muted-foreground font-medium min-w-[60px] text-center">
                        {currentSlideIndex + 1} of {displayedSlides.length}
                      </span>
                      <Button variant="outline" size="sm" onClick={goToNextSlide} disabled={currentSlideIndex >= displayedSlides.length - 1} className="p-2">
                        <FiChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Slide view */}
                  {currentSlide && (
                    <SlideView
                      slide={currentSlide}
                      showSpeakerNotes={showSpeakerNotes}
                      isRegenerating={regeneratingSlide === currentSlideIndex}
                      onRegenerate={() => handleRegenerateSlide(currentSlideIndex)}
                    />
                  )}

                  {/* Thumbnail strip */}
                  <ThumbnailStrip
                    slides={displayedSlides}
                    currentIndex={currentSlideIndex}
                    onSelect={setCurrentSlideIndex}
                  />
                </>
              )}

              {/* Agent Info */}
              <div className="mt-8">
                <AgentInfoSection activeAgentId={activeAgentId} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}
