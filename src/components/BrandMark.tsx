export function BrandMark({ size, rounded = false }: { size: number; rounded?: boolean }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(circle at 50% 20%, #2a2440 0%, #0b0b12 70%)",
        borderRadius: rounded ? size * 0.22 : 0,
      }}
    >
      <div
        style={{
          width: size * 0.62,
          height: size * 0.62,
          borderRadius: size * 0.2,
          background: "#ffcc33",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#1a1400",
          fontSize: size * 0.44,
          fontWeight: 900,
          letterSpacing: -size * 0.02,
        }}
      >
        M
      </div>
    </div>
  );
}
