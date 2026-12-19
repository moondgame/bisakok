tailwind.config = {
      theme: {
        extend: {
          fontFamily: {
            display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
            sans: ['Inter', 'system-ui', 'sans-serif'],
            mono: ['"JetBrains Mono"', 'monospace']
          },
          colors: {
            ink: '#0F172A',
            paper: '#FAFAFA',
            accent: {
              DEFAULT: '#E8571A',
              dark: '#C9440D',
              soft: '#FFF4EE',
              border: '#FCD5C3'
            }
          },
          boxShadow: {
            soft: '0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.05)',
            lift: '0 12px 32px rgba(15,23,42,0.10)',
            bar: '0 -8px 28px rgba(15,23,42,0.08)'
          }
        }
      }
    };
