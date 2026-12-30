import { config, fields, collection, singleton } from '@keystatic/core';

export default config({
  storage: import.meta.env.DEV
    ? { kind: 'local' }
    : { kind: 'github', repo: 'Vinuga530/Powernet-Site' },

  ui: {
    brand: { name: 'Powernet' },
    navigation: {
      'Content': ['events', 'projects', 'services', 'hotlines', 'processSteps'],
      'Page sections': ['hero', 'eventsHero', 'homepageAbout'],
      'Company details': ['settings', 'stats'],
    },
  },

  collections: {
    events: collection({
      label: 'Events',
      slugField: 'title',
      path: 'src/content/events/*',
      format: { data: 'yaml' },
      entryLayout: 'form',
      columns: ['title', 'date', 'category'],
      schema: {
        title: fields.slug({
          name: {
            label: 'Event Title',
            description: 'The event name shown on the Events page.',
          },
        }),
        image: fields.image({
          label: 'Cover Image',
          description: 'The main photo shown on the Events card.',
          directory: 'public/images/events',
          publicPath: '/images/events/',
          validation: { isRequired: true },
        }),
        gallery: fields.array(
          fields.object({
            image: fields.image({
              label: 'Photo',
              directory: 'public/images/events',
              publicPath: '/images/events/',
              validation: { isRequired: true },
            }),
            alt: fields.text({
              label: 'Photo description (optional)',
              description: 'Describe this photo for visitors using screen readers.',
            }),
          }),
          {
            label: 'Gallery Photos (optional)',
            itemLabel: (props) => props.fields.alt.value || 'Gallery photo',
          },
        ),
        category: fields.text({
          label: 'Category (optional)',
          description: 'Only shown when provided.',
        }),
        date: fields.date({
          label: 'Event Date (optional)',
          description: 'Only shown when provided.',
        }),
        description: fields.text({
          label: 'Description (optional)',
          description: 'A short summary shown with the event.',
          multiline: true,
        }),
      },
    }),

    projects: collection({
      label: 'Projects',
      slugField: 'title',
      path: 'src/content/projects/*',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        title: fields.slug({
          name: {
            label: 'Short Description',
            description: 'e.g. "Server Room Power & UPS Installation" — shown in red under the client name. Also used to generate the filename.',
          },
        }),
        client: fields.text({
          label: 'Client / Site Name',
          description: 'e.g. "The World Bank Sri Lanka" — shown as the big headline',
        }),
        category: fields.text({
          label: 'Category',
          description: 'e.g. "Electrical & UPS", "Network Infrastructure"',
        }),
        year: fields.integer({ label: 'Year', defaultValue: new Date().getFullYear() }),
        status: fields.select({
          label: 'Project Status',
          description: 'Choose whether this project appears under Completed or On Going.',
          options: [
            { label: 'Completed', value: 'completed' },
            { label: 'On Going', value: 'ongoing' },
          ],
          defaultValue: 'completed',
        }),
        image: fields.image({
          label: 'Project Photo',
          description: 'Upload a project photo directly from your device (JPG, PNG, WebP)',
          directory: 'public/images/projects',
          publicPath: '/images/projects/',
        }),
        summary: fields.text({
          label: 'Summary',
          description: 'The paragraph shown under the title',
          multiline: true,
        }),
        specs: fields.array(
          fields.text({ label: 'Point' }),
          {
            label: 'Key Points',
            description: 'The bullet list (e.g. "Redundant UPS power backup")',
            itemLabel: (props) => props.value || 'New point',
          }
        ),
        order: fields.integer({
          label: 'Display Order',
          description: 'Lower numbers show first (1, 2, 3...)',
          defaultValue: 99,
        }),
      },
    }),

    services: collection({
      label: 'Services',
      slugField: 'title',
      path: 'src/content/services/*',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        title: fields.slug({
          name: {
            label: 'Service Title',
            description: 'e.g. "Backup Power & Industrial UPS"',
          },
        }),
        summary: fields.text({
          label: 'Description',
          description: 'The paragraph shown under the title',
          multiline: true,
        }),
        scope: fields.array(
          fields.text({ label: 'Item' }),
          {
            label: 'What This Covers',
            description: 'Shown as a single line separated by dots',
            itemLabel: (props) => props.value || 'New item',
          }
        ),
        anchorId: fields.text({
          label: 'Anchor ID (optional)',
          description: 'Only set this if the footer links to this specific service, e.g. "data-voice". Leave blank otherwise.',
        }),
        order: fields.integer({
          label: 'Display Order',
          description: 'Lower numbers show first (1, 2, 3...)',
          defaultValue: 99,
        }),
      },
    }),

    hotlines: collection({
      label: 'Department Hotlines',
      slugField: 'department',
      path: 'src/content/hotlines/*',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        department: fields.slug({
          name: { label: 'Department Name', description: 'e.g. "Network & Cabling Support"' },
        }),
        phone: fields.text({ label: 'Phone Number' }),
        order: fields.integer({
          label: 'Display Order',
          description: 'Lower numbers show first (1, 2, 3...)',
          defaultValue: 99,
        }),
      },
    }),

    processSteps: collection({
      label: 'How We Work (Process Steps)',
      slugField: 'title',
      path: 'src/content/process-steps/*',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        title: fields.slug({
          name: { label: 'Step Name', description: 'e.g. "Enquiry", "Survey", "Install", "Handover"' },
        }),
        description: fields.text({
          label: 'Description',
          description: 'One or two sentences explaining this step',
          multiline: true,
        }),
        order: fields.integer({
          label: 'Display Order',
          description: 'Steps display left-to-right in this order (1, 2, 3, 4...)',
          defaultValue: 99,
        }),
      },
    }),
  },

  singletons: {
    settings: singleton({
      label: 'Company Info',
      path: 'src/content/settings/company',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        addressLine1: fields.text({ label: 'Office Address Line 1', description: 'e.g. "No 9, Park Avenue"' }),
        addressLine2: fields.text({ label: 'Office Address Line 2', description: 'e.g. "Colombo 8"' }),
        country: fields.text({ label: 'Country', defaultValue: 'Sri Lanka' }),
        warehouseAddressLine1: fields.text({ label: 'Warehouse Address Line 1' }),
        warehouseAddressLine2: fields.text({ label: 'Warehouse Address Line 2' }),
        primaryPhone: fields.text({ label: 'General Phone Number' }),
        fax: fields.text({ label: 'Fax Number' }),
        primaryEmail: fields.text({ label: 'Email Address' }),
        mapsEmbedUrl: fields.text({
          label: 'Google Maps Embed URL',
          description: 'From Google Maps: Share → Embed a map → copy the src="..." link',
        }),
        mapsSearchUrl: fields.text({
          label: 'Google Maps Directions URL',
          description: 'A regular Google Maps link people can click for directions',
        }),
      },
    }),

    stats: singleton({
      label: 'Company Stats',
      path: 'src/content/stats/company',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        ownershipValue: fields.text({ label: 'Ownership Value', description: 'e.g. "100%"' }),
        ownershipLabel: fields.text({ label: 'Ownership Label', description: 'e.g. "Sri Lankan"' }),
        permanentStaffValue: fields.text({ label: 'Permanent Staff Value', description: 'e.g. "150+"' }),
        permanentStaffLabel: fields.text({ label: 'Permanent Staff Label' }),
        contractualStaffValue: fields.text({ label: 'Contractual Staff Value', description: 'e.g. "200+"' }),
        contractualStaffLabel: fields.text({ label: 'Contractual Staff Label' }),
        coverageValue: fields.text({ label: 'Coverage Value', description: 'e.g. "Islandwide"' }),
        coverageLabel: fields.text({ label: 'Coverage Label', description: 'e.g. "Delivery"' }),
        annualTurnover: fields.text({ label: 'Annual Turnover', description: 'e.g. "Rs. 120M"' }),
      },
    }),

    hero: singleton({
      label: 'Homepage Hero',
      path: 'src/content/hero/company',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        headlineLine1: fields.text({ label: 'Headline Line 1', description: 'e.g. "INFRASTRUCTURE,"' }),
        headlineLine2: fields.text({ label: 'Headline Line 2', description: 'e.g. "CONNECTED."' }),
        subtitle: fields.text({ label: 'Subtitle', multiline: true }),
        primaryButtonLabel: fields.text({ label: 'Primary Button Text', description: 'e.g. "Get a Quote"' }),
        secondaryButtonLabel: fields.text({ label: 'Secondary Button Text', description: 'e.g. "Explore Services"' }),
        backgroundImage: fields.image({
          label: 'Background Image',
          description: 'Upload a custom background photo (JPG, PNG, WebP). Leave blank to keep the default background.',
          directory: 'public/images/hero',
          publicPath: '/images/hero/',
        }),
        backgroundVideo: fields.file({
          label: 'Background Video File (.mp4 / .webm)',
          description: 'Upload a small video (< 4 MB). For larger hero videos, upload in /admin/media or use Background Video URL below.',
          directory: 'public/videos/hero',
          publicPath: '/videos/hero/',
        }),
        backgroundVideoUrl: fields.url({
          label: 'Or Background Video URL (External)',
          description: 'Optional direct link to an MP4 video (e.g. CDN or cloud storage). Overrides video file if provided.',
        }),
      },
    }),

    eventsHero: singleton({
      label: 'Events Page Hero',
      path: 'src/content/events-hero/events',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        backgroundVideo: fields.file({
          label: 'Background Video File (.mp4 / .webm)',
          description: 'Upload a small video (< 4 MB). For larger videos, upload to /videos/events in the media library and paste its path below.',
          directory: 'public/videos/events',
          publicPath: '/videos/events/',
        }),
        backgroundVideoUrl: fields.text({
          label: 'Background Video URL or Path (optional)',
          description: 'A public MP4 or WebM URL, or a local path such as /videos/events/event-background.mp4. This takes priority over the uploaded file.',
        }),
      },
    }),

    homepageAbout: singleton({
      label: 'Homepage About Section',
      path: 'src/content/homepage-about/company',
      format: { data: 'yaml' },
      entryLayout: 'form',
      schema: {
        eyebrow: fields.text({ label: 'Small Label Above Title' }),
        title: fields.text({ label: 'Title' }),
        body: fields.text({ label: 'Body Paragraph', multiline: true }),
        specialties: fields.array(
          fields.text({ label: 'Item' }),
          {
            label: 'Specialty List',
            description: 'The bullet list of specialties shown on the right side',
            itemLabel: (props) => props.value || 'New item',
          }
        ),
        watermarkWord: fields.text({
          label: 'Background Watermark Word',
          description: 'The large faint word in the background of this section',
        }),
        secondaryButtonLabel: fields.text({ label: 'Secondary Button Text' }),
      },
    }),

  },
});
