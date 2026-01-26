const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border/40 bg-background/50">
      <div className="container py-6">
        <p className="text-center text-sm text-muted-foreground">
          © {currentYear} WaveAd
        </p>
      </div>
    </footer>
  );
};

export default Footer;
