import { useEffect, useState } from "react"
import { Animated, Easing, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native"

type SkeletonProps = {
  width?: DimensionValue
  height?: number
  radius?: number
  style?: StyleProp<ViewStyle>
}

export function Skeleton({ width = "100%", height = 14, radius = 8, style }: SkeletonProps) {
  const [opacity] = useState(() => new Animated.Value(0.55))

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => {
      loop.stop()
    }
  }, [opacity])

  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: "#e2e8f0", opacity }, style]} />
}

export function DashboardSkeleton({ topInset = 0 }: { topInset?: number }) {
  return (
    <View style={{ flex: 1, backgroundColor: "#f8fafc", paddingTop: topInset + 12, paddingHorizontal: 16 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <Skeleton width={150} height={20} />
        <Skeleton width={84} height={20} />
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} height={56} radius={12} style={{ flex: 1 }} />
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} height={96} radius={12} width="48%" />
        ))}
      </View>
      <Skeleton height={170} radius={12} style={{ marginTop: 12 }} />
    </View>
  )
}

export function ListSkeleton({ topInset = 0, rows = 7 }: { topInset?: number; rows?: number }) {
  return (
    <View style={{ flex: 1, backgroundColor: "#f8fafc", paddingTop: topInset + 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, marginBottom: 12 }}>
        <Skeleton width={120} height={20} />
        <Skeleton width={72} height={32} radius={12} />
      </View>
      <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
        <Skeleton height={34} radius={12} />
      </View>
      <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
        <Skeleton height={36} radius={12} />
      </View>
      <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16, marginBottom: 12 }}>
        <Skeleton height={60} radius={12} style={{ flex: 1 }} />
        <Skeleton height={60} radius={12} style={{ flex: 1 }} />
      </View>
      {Array.from({ length: rows }).map((_, index) => (
        <View key={index} style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 10, gap: 10 }}>
          <Skeleton width={28} height={28} radius={14} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="70%" height={12} />
            <Skeleton width="40%" height={10} />
          </View>
          <Skeleton width={64} height={12} />
        </View>
      ))}
    </View>
  )
}
