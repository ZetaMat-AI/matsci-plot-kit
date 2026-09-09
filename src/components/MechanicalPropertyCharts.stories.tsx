import type { Meta, StoryObj } from "@storybook/react";
import { MechanicalPropertyCharts } from "./MechanicalPropertyCharts";
import { mockMechanical } from "../demo/mock-data";

const meta = {
  title: "Scientific/Mechanical/MechanicalPropertyCharts",
  component: MechanicalPropertyCharts,
  tags: ["autodocs"],
  args: {
    charts: mockMechanical,
    labels: {
      youngModulus: "In-plane Young's modulus",
      poissonRatio: "Poisson ratio",
      shearModulus: "Shear modulus",
    },
    height: 280,
  },
} satisfies Meta<typeof MechanicalPropertyCharts>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const PartialData: Story = {
  args: { charts: { youngModulus: mockMechanical.youngModulus, poissonRatio: null, shearModulus: mockMechanical.shearModulus }, emptyLabel: "No directional data" },
};
