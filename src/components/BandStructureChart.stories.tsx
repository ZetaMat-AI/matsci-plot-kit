import type { Meta, StoryObj } from "@storybook/react";
import { BandStructureChart } from "./BandStructureChart";
import { mockBandStructure } from "../demo/mock-data";

const meta = {
  title: "Scientific/Electronic structure/BandStructureChart",
  component: BandStructureChart,
  tags: ["autodocs"],
  args: {
    data: mockBandStructure,
    title: "Band structure",
    labels: { x: "Wave vector", y: "Energy (eV)" },
    height: 360,
    showMarkers: true,
  },
} satisfies Meta<typeof BandStructureChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithoutBandEdgeMarkers: Story = {
  args: { showMarkers: false },
};

export const Empty: Story = {
  args: { data: { x: [], series: [] }, emptyLabel: "No band structure data" },
};
