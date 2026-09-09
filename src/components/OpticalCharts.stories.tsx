import type { Meta, StoryObj } from "@storybook/react";
import { AbsorptionSpectrumChart } from "./AbsorptionSpectrumChart";
import { DielectricFunctionChart } from "./DielectricFunctionChart";
import { mockAbsorption, mockDielectricImaginary, mockDielectricReal } from "../demo/mock-data";

const meta = {
  title: "Scientific/Optical",
  tags: ["autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const AbsorptionSpectrum: Story = {
  render: () => <AbsorptionSpectrumChart series={[mockAbsorption]} title="Absorption spectrum" />,
};

export const DielectricFunction: Story = {
  render: () => (
    <DielectricFunctionChart
      real={mockDielectricReal}
      imaginary={mockDielectricImaginary}
      title="Dielectric function"
    />
  ),
};
